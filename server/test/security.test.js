import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';
import { DateTime } from 'luxon';
import { createStore } from '../src/store.js';
import { createApp } from '../src/app.js';
import { createCryptoService, generateEphemeralKeys, isEncrypted } from '../src/crypto.js';
import { hashPassword } from '../src/auth.js';
import { migrateStore } from '../src/migrate-encrypt.js';
import { zone } from '../src/appointments.js';

const PASSWORD = 'SecurePassword!2026';

describe('security audit controls: auth, ownership, RBAC, encryption & migration', () => {
  let store, app, crypto, keys, passwordHash;
  const date = DateTime.now().setZone(zone).plus({ days: 8 }).startOf('week').toISODate();

  beforeEach(async () => {
    keys = generateEphemeralKeys();
    crypto = createCryptoService({ encryptionKey: keys.encryptionKey, blindIndexKey: keys.blindIndexKey });
    passwordHash = await hashPassword(PASSWORD);
    store = await createStore('', { crypto, seedPasswordHash: passwordHash });
    app = createApp(store, { crypto, jwtSecret: keys.jwtSecret, isTest: true });
  });

  afterEach(async () => { await store.close(); });

  async function loginAs(email) {
    const agent = supertest.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return { agent, user: res.body.data.user };
  }

  async function registerPatient(fullName, email) {
    const agent = supertest.agent(app);
    const res = await agent.post('/api/v1/auth/register').send({ fullName, email, password: PASSWORD });
    expect(res.status).toBe(201);
    return { agent, user: res.body.data.user };
  }

  async function availableSlots() {
    const res = await supertest(app).get(`/api/v1/doctors/doc-maya/slots?date=${date}`);
    expect(res.status).toBe(200);
    return res.body.data;
  }

  it('rejects unauthenticated access and completely ignores X-Demo-User header', async () => {
    const api = supertest(app);
    const protectedEndpoints = [
      ['get', '/api/v1/auth/me'],
      ['get', '/api/v1/profile'],
      ['patch', '/api/v1/profile'],
      ['get', '/api/v1/appointments'],
      ['post', '/api/v1/appointments'],
      ['get', '/api/v1/appointments/some-id'],
      ['patch', '/api/v1/appointments/some-id/status'],
      ['patch', '/api/v1/appointments/some-id/reschedule'],
      ['get', '/api/v1/reception/patients'],
      ['post', '/api/v1/reception/patients'],
      ['get', '/api/v1/admin/users'],
      ['post', '/api/v1/admin/users'],
      ['patch', '/api/v1/admin/users/u-patient'],
      ['get', '/api/v1/admin/departments'],
      ['post', '/api/v1/admin/departments'],
      ['get', '/api/v1/admin/doctors'],
      ['get', '/api/v1/admin/content'],
      ['get', '/api/v1/admin/audit'],
      ['get', '/api/v1/admin/enquiries']
    ];
    for (const [method, path] of protectedEndpoints) {
      const res = await api[method](path).set('X-Demo-User', 'u-admin').send({});
      expect(res.status, `${method.toUpperCase()} ${path}`).toBe(401);
    }

    // Legacy demo endpoints must be gone
    expect((await api.get('/api/v1/demo/accounts')).status).toBe(404);
    expect((await api.post('/api/v1/demo/register').send({ fullName: 'X', email: 'x@example.test' })).status).toBe(404);
  });

  it('rejects forged JWTs and immediately revokes disabled accounts', async () => {
    const forged = jwt.sign({ sub: 'u-admin', role: 'ADMIN' }, 'wrong-secret-key-that-is-not-the-real-one', { algorithm: 'HS256' });
    expect((await supertest(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${forged}`)).status).toBe(401);

    const { agent: patient, user } = await registerPatient('Revoke Me', 'revoke@example.test');
    const { agent: admin } = await loginAs('taylor@example.test');
    expect((await patient.get('/api/v1/profile')).status).toBe(200);
    expect((await admin.patch(`/api/v1/admin/users/${user._id}`).send({ status: 'DISABLED' })).status).toBe(200);
    expect((await patient.get('/api/v1/profile')).status).toBe(401);
  });

  it('prevents Patient B from reading, listing, cancelling, or rescheduling Patient A appointments', async () => {
    const { agent: patientA } = await registerPatient('Patient A', 'patient-a@example.test');
    const { agent: patientB } = await registerPatient('Patient B', 'patient-b@example.test');
    const slots = await availableSlots();

    const created = await patientA.post('/api/v1/appointments').send({
      doctorId: 'doc-maya',
      startAt: slots[0].startAt,
      reasonForVisit: 'Confidential chest pain history'
    });
    expect(created.status).toBe(201);
    const apptId = created.body.data._id;

    // Patient B list does not contain Patient A's appointment
    const listB = await patientB.get('/api/v1/appointments');
    expect(listB.status).toBe(200);
    expect(listB.body.data).toHaveLength(0);

    // Patient B direct read returns 404 (no existence leak)
    expect((await patientB.get(`/api/v1/appointments/${apptId}`)).status).toBe(404);

    // Patient B cannot cancel or modify status of Patient A's appointment
    expect((await patientB.patch(`/api/v1/appointments/${apptId}/status`).send({ status: 'CANCELLED' })).status).toBe(404);

    // Patient B cannot reschedule Patient A's appointment
    expect((await patientB.patch(`/api/v1/appointments/${apptId}/reschedule`).send({ startAt: slots[1].startAt })).status).toBe(404);

    // Patient A's appointment remains intact and REQUESTED
    const checkA = await patientA.get(`/api/v1/appointments/${apptId}`);
    expect(checkA.status).toBe(200);
    expect(checkA.body.data.status).toBe('REQUESTED');
    expect(checkA.body.data.reasonForVisit).toBe('Confidential chest pain history');
  });

  it('ignores spoofed userId, patientId, and role from request body or query', async () => {
    const { agent: patientA, user: userA } = await registerPatient('Owner A', 'ownera@example.test');
    const { agent: patientB } = await registerPatient('Attacker B', 'attackerb@example.test');
    const profileA = (await patientA.get('/api/v1/profile')).body.data.profile;

    // Attacker B sends role: ADMIN during registration
    const evilReg = await supertest(app).post('/api/v1/auth/register').send({
      fullName: 'Evil User',
      email: 'evil@example.test',
      password: PASSWORD,
      role: 'ADMIN',
      status: 'ACTIVE'
    });
    expect(evilReg.status).toBe(201);
    expect(evilReg.body.data.user.role).toBe('PATIENT');

    // Attacker B tries to book appointment specifying Patient A's patientId/userId
    const slots = await availableSlots();
    const booked = await patientB.post('/api/v1/appointments').send({
      doctorId: 'doc-maya',
      startAt: slots[0].startAt,
      patientId: profileA._id,
      userId: userA._id
    });
    expect(booked.status).toBe(201);
    expect(booked.body.data.patientId).not.toBe(profileA._id);

    // Attacker B tries to query Patient A's appointments via query params
    const spoofedList = await patientB.get(`/api/v1/appointments?patientId=${profileA._id}&userId=${userA._id}`);
    expect(spoofedList.status).toBe(200);
    expect(spoofedList.body.data).toHaveLength(1);
    expect(spoofedList.body.data[0].patientId).not.toBe(profileA._id);

    // Attacker B tries to update Patient A's profile by sending userId in body
    await patientB.patch('/api/v1/profile').send({ fullName: 'Hacked Name', userId: userA._id, phone: '9999999999' });
    const reloadedA = await patientA.get('/api/v1/profile');
    expect(reloadedA.body.data.user.fullName).toBe('Owner A');
    expect(reloadedA.body.data.profile.phone).toBe('');
  });

  it('prevents Doctor B from reading or completing Doctor A appointments', async () => {
    const { agent: patient } = await loginAs('alex@example.test');
    const { agent: reception } = await loginAs('jordan@example.test');
    const { agent: doctorA } = await loginAs('maya@example.test');
    const { agent: doctorB } = await loginAs('noah@example.test');

    const slots = await availableSlots();
    const appt = (await patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt: slots[0].startAt })).body.data;
    await reception.patch(`/api/v1/appointments/${appt._id}/status`).send({ status: 'CONFIRMED' });
    await reception.patch(`/api/v1/appointments/${appt._id}/status`).send({ status: 'CHECKED_IN' });

    // Doctor B cannot see or complete Doctor A's appointment
    expect((await doctorB.get('/api/v1/appointments')).body.data).toHaveLength(0);
    expect((await doctorB.get(`/api/v1/appointments/${appt._id}`)).status).toBe(404);
    expect((await doctorB.patch(`/api/v1/appointments/${appt._id}/status`).send({ status: 'COMPLETED' })).status).toBe(404);

    // Receptionist & Admin cannot mark appointment as COMPLETED (doctor-only)
    const { agent: admin } = await loginAs('taylor@example.test');
    expect((await reception.patch(`/api/v1/appointments/${appt._id}/status`).send({ status: 'COMPLETED' })).status).toBe(403);
    expect((await admin.patch(`/api/v1/appointments/${appt._id}/status`).send({ status: 'COMPLETED' })).status).toBe(403);

    // Assigned Doctor A can complete it
    expect((await doctorA.patch(`/api/v1/appointments/${appt._id}/status`).send({ status: 'COMPLETED' })).status).toBe(200);
  });

  it('enforces server-side RBAC on admin and reception routes', async () => {
    const { agent: patient } = await loginAs('alex@example.test');
    const { agent: doctor } = await loginAs('maya@example.test');
    const { agent: reception } = await loginAs('jordan@example.test');

    for (const agent of [patient, doctor, reception]) {
      expect((await agent.get('/api/v1/admin/users')).status).toBe(403);
      expect((await agent.get('/api/v1/admin/enquiries')).status).toBe(403);
      expect((await agent.get('/api/v1/admin/audit')).status).toBe(403);
      expect((await agent.post('/api/v1/admin/departments').send({ name: 'X', slug: 'x', description: 'y' })).status).toBe(403);
    }
    for (const agent of [patient, doctor]) {
      expect((await agent.get('/api/v1/reception/patients')).status).toBe(403);
      expect((await agent.post('/api/v1/reception/patients').send({ fullName: 'X', email: 'x2@example.test' })).status).toBe(403);
    }
  });

  it('encrypts sensitive fields with AES-256-GCM at rest, hashes passwords with bcrypt, and sanitizes responses', async () => {
    const { agent: patient, user } = await registerPatient('Sensitive User', 'secret.person@example.test');
    await patient.patch('/api/v1/profile').send({ fullName: 'Sensitive User', phone: '+91-9876543210', dateOfBirth: '1992-05-14' });
    const slots = await availableSlots();
    const appt = await patient.post('/api/v1/appointments').send({
      doctorId: 'doc-maya',
      startAt: slots[0].startAt,
      reasonForVisit: 'Migraine follow-up'
    });
    await supertest(app).post('/api/v1/contact').send({
      name: 'Concerned Visitor',
      email: 'visitor.secret@example.test',
      message: 'Private medical question'
    });

    // Check RAW stored documents in database
    const rawUser = (await store.listRaw('users')).find(u => u._id === user._id);
    expect(isEncrypted(rawUser.email)).toBe(true);
    expect(rawUser.email).not.toContain('secret.person');
    expect(rawUser.emailHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rawUser.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(rawUser.passwordHash).not.toContain(PASSWORD);

    const rawPatient = (await store.listRaw('patients')).find(p => p.userId === user._id);
    expect(isEncrypted(rawPatient.phone)).toBe(true);
    expect(isEncrypted(rawPatient.dateOfBirth)).toBe(true);

    const rawAppt = (await store.listRaw('appointments')).find(a => a._id === appt.body.data._id);
    expect(isEncrypted(rawAppt.reasonForVisit)).toBe(true);
    expect(rawAppt.reasonForVisit).not.toContain('Migraine');

    const rawEnquiry = (await store.listRaw('enquiries'))[0];
    expect(isEncrypted(rawEnquiry.name)).toBe(true);
    expect(isEncrypted(rawEnquiry.email)).toBe(true);
    expect(isEncrypted(rawEnquiry.message)).toBe(true);

    // Check API responses never expose passwordHash, emailHash, slotKey, ciphertext, or public doctor userId
    const profileRes = await patient.get('/api/v1/profile');
    expect(profileRes.body.data.user.passwordHash).toBeUndefined();
    expect(profileRes.body.data.user.emailHash).toBeUndefined();
    expect(profileRes.body.data.user.email).toBe('secret.person@example.test');
    expect(profileRes.body.data.profile.phone).toBe('+91-9876543210');
    expect(profileRes.body.data.profile.dateOfBirth).toBe('1992-05-14');

    const doctorsRes = await supertest(app).get('/api/v1/doctors');
    expect(doctorsRes.body.data[0].userId).toBeUndefined();

    const { agent: admin } = await loginAs('taylor@example.test');
    const adminUsers = await admin.get('/api/v1/admin/users');
    for (const u of adminUsers.body.data) {
      expect(u.passwordHash).toBeUndefined();
      expect(u.emailHash).toBeUndefined();
      expect(isEncrypted(u.email)).toBe(false);
    }
    expect(appt.body.data.slotKey).toBeUndefined();
    expect(appt.body.data.reasonForVisit).toBe('Migraine follow-up');
  });

  it('runs the encryption migration idempotently without double-encrypting legacy records', async () => {
    // Create a store WITHOUT encryption to simulate legacy plaintext records
    const legacyStore = await createStore('');
    const p = await legacyStore.insert('patients', { userId: 'u-legacy', phone: '9822001122', dateOfBirth: '1988-01-20' });
    const a = await legacyStore.insert('appointments', {
      patientId: p._id, doctorId: 'doc-maya', departmentId: 'd-heart',
      startAt: new Date().toISOString(), endAt: new Date().toISOString(),
      status: 'REQUESTED', reference: 'HV-LEG1', reasonForVisit: 'Legacy knee pain'
    });
    const e = await legacyStore.insert('enquiries', { name: 'Old Visitor', email: 'old@example.test', message: 'Legacy message' });

    // Dry run must NOT modify anything
    const drySummary = await migrateStore(legacyStore, crypto, { dryRun: true });
    expect(drySummary.users.updated).toBeGreaterThan(0);
    expect(isEncrypted((await legacyStore.listRaw('patients')).find(x => x._id === p._id).phone)).toBe(false);

    // First apply run encrypts everything once
    const firstRun = await migrateStore(legacyStore, crypto, { dryRun: false });
    expect(firstRun.patients.updated).toBe(1);
    expect(firstRun.appointments.updated).toBe(1);
    expect(firstRun.enquiries.updated).toBe(1);

    const snapshotUser = (await legacyStore.listRaw('users')).find(u => u._id === 'u-patient');
    const snapshotPatient = (await legacyStore.listRaw('patients')).find(x => x._id === p._id);
    const snapshotAppt = (await legacyStore.listRaw('appointments')).find(x => x._id === a._id);
    const snapshotEnquiry = (await legacyStore.listRaw('enquiries')).find(x => x._id === e._id);

    expect(isEncrypted(snapshotUser.email)).toBe(true);
    expect(snapshotUser.emailHash).toBe(crypto.blindIndex('alex@example.test'));
    expect(isEncrypted(snapshotPatient.phone)).toBe(true);
    expect(isEncrypted(snapshotPatient.dateOfBirth)).toBe(true);
    expect(isEncrypted(snapshotAppt.reasonForVisit)).toBe(true);
    expect(isEncrypted(snapshotEnquiry.email)).toBe(true);

    // Second apply run MUST be a no-op (zero double encryption!)
    const secondRun = await migrateStore(legacyStore, crypto, { dryRun: false });
    expect(secondRun.users.updated).toBe(0);
    expect(secondRun.patients.updated).toBe(0);
    expect(secondRun.appointments.updated).toBe(0);
    expect(secondRun.enquiries.updated).toBe(0);

    const afterSecondPatient = (await legacyStore.listRaw('patients')).find(x => x._id === p._id);
    expect(afterSecondPatient.phone).toBe(snapshotPatient.phone);
    expect(crypto.decrypt(afterSecondPatient.phone)).toBe('9822001122');
    expect(crypto.decrypt(snapshotAppt.reasonForVisit)).toBe('Legacy knee pain');
    expect(crypto.decrypt(snapshotEnquiry.message)).toBe('Legacy message');
    await legacyStore.close();
  });
});
