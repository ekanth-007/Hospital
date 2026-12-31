import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import supertest from 'supertest';
import { DateTime } from 'luxon';
import { createStore } from '../src/store.js';
import { createApp } from '../src/app.js';
import { createCryptoService, generateEphemeralKeys } from '../src/crypto.js';
import { hashPassword } from '../src/auth.js';
import { slotsForDate, zone } from '../src/appointments.js';

const TEST_PASSWORD = 'StrongTestPassword!123';

describe('clinic authenticated workflows', () => {
  let store, app, keys, passwordHash;
  const date = DateTime.now().setZone(zone).plus({ days: 8 }).startOf('week').toISODate();

  beforeEach(async () => {
    keys = generateEphemeralKeys();
    const crypto = createCryptoService({ encryptionKey: keys.encryptionKey, blindIndexKey: keys.blindIndexKey });
    passwordHash = await hashPassword(TEST_PASSWORD);
    store = await createStore('', { crypto, seedPasswordHash: passwordHash });
    app = createApp(store, { crypto, jwtSecret: keys.jwtSecret, isTest: true });
  });

  afterEach(async () => { await store.close(); });

  async function loginAs(email, password = TEST_PASSWORD) {
    const agent = supertest.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return agent;
  }

  async function firstSlot(client) {
    const response = await client.get(`/api/v1/doctors/doc-maya/slots?date=${date}`);
    return response.body.data[0].startAt;
  }

  it('manages a consultation bill and delivers a portal notification', async () => {
    const patient = await loginAs('alex@example.test');
    const admin = await loginAs('taylor@example.test');
    const startAt = await firstSlot(patient);
    const booking = await patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt }).expect(201);
    const bill = await admin.patch('/api/v1/admin/billing/' + booking.body.data._id).send({ amountPaise: 50000, received: true }).expect(200);
    expect(bill.body.data.updated).toBe(true);
    const patients = await admin.get('/api/v1/reception/patients').expect(200);
    const selected = patients.body.data.find(p => p._id === booking.body.data.patientId);
    await admin.post('/api/v1/admin/notifications').send({ patientId: selected._id, title: 'Visit update', message: 'Please contact reception.' }).expect(201);
    const alerts = await patient.get('/api/v1/patient/notifications').expect(200);
    expect(alerts.body.data[0].title).toBe('Visit update');
    await patient.post('/api/v1/patient/notifications/' + alerts.body.data[0]._id + '/read').expect(200);
  });

  it('records hospital feedback for a patient', async () => {
    const patient = await loginAs('alex@example.test');
    const created = await patient.post('/api/v1/patient/reviews').send({ rating: 5, comment: 'Helpful reception team.' }).expect(201);
    const mine = await patient.get('/api/v1/patient/reviews').expect(200);
    expect(mine.body.data.some(r => r._id === created.body.data._id)).toBe(true);
    const published = await supertest(app).get('/api/v1/reviews').expect(200);
    expect(published.body.data.some(r => r._id === created.body.data._id)).toBe(true);
  });

  it('approves an enquiry and sends a reply through the configured mail service', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('Delivery unavailable')).mockResolvedValueOnce();
    app = createApp(store, { crypto: store.crypto, jwtSecret: keys.jwtSecret, isTest: true, sendEnquiryReply: send });
    await supertest(app).post('/api/v1/contact').send({ name: 'Test Visitor', email: 'visitor@example.test', message: 'Please share clinic hours.' }).expect(201);
    const admin = await loginAs('taylor@example.test');
    const inbox = await admin.get('/api/v1/admin/enquiries').expect(200);
    const id = inbox.body.data[0]._id;
    await admin.post('/api/v1/admin/enquiries/' + id + '/approve').expect(200);
    await admin.post('/api/v1/admin/enquiries/' + id + '/reply').send({ message: 'We open at nine.' }).expect(502);
    const reply = await admin.post('/api/v1/admin/enquiries/' + id + '/reply').send({ message: 'We open at nine.' }).expect(200);
    expect(reply.body.data.status).toBe('REPLIED');
    expect(send).toHaveBeenLastCalledWith({ to: 'visitor@example.test', name: 'Test Visitor', message: 'We open at nine.' });
  });

  it('admin sets a consultation fee without changing the existing UPI details', async () => {
    const doctor = await loginAs('maya@example.test');
    const admin = await loginAs('taylor@example.test');
    expect((await doctor.put('/api/v1/doctor/payment-settings').send({ upiId: 'demo@bank', feePaise: 50000 })).status).toBe(200);
    const updated = await admin.patch('/api/v1/admin/doctors/doc-maya').send({ feePaise: 65000 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.feePaise).toBe(65000);
    const settings = await doctor.get('/api/v1/doctor/payment-settings');
    expect(settings.body.data.upiId).toBe('demo@bank');
    expect((await supertest(app).get('/api/v1/doctors/doc-maya/payment-options')).body.data.feePaise).toBe(65000);
  });

  it('registers a doctor profile with professional details', async () => {
    const admin = await loginAs('taylor@example.test');
    const created = await admin.post('/api/v1/admin/doctors').send({
      fullName: 'Dr. Test Physician', email: 'physician@example.test', departmentId: 'd-heart',
      specialty: 'Cardiology', qualifications: ['MD'], experienceYears: 5, bio: 'Cardiology consultations.',
      registrationNumber: 'TEST-123', languages: ['Marathi', 'English'], clinicPhone: '02012345678',
      profileImageUrl: 'https://example.test/doctor.jpg', publiclyListed: true
    });
    expect(created.status).toBe(201);
    const profile = await supertest(app).get(`/api/v1/doctors/${created.body.data._id}`);
    expect(profile.body.data.registrationNumber).toBe('TEST-123');
    expect(profile.body.data.languages).toEqual(['Marathi', 'English']);
  });

  it('patient brief shows the condition and symptoms reported during booking', async () => {
    const patient = await loginAs('alex@example.test');
    const doctor = await loginAs('maya@example.test');
    const startAt = await firstSlot(patient);
    const booking = await patient.post('/api/v1/appointments').send({
      doctorId: 'doc-maya', startAt, reportedCondition: 'Asthma', symptoms: 'Cough for three days'
    });
    expect(booking.status).toBe(201);
    const brief = await doctor.get(`/api/v1/appointments/${booking.body.data._id}/patient-brief`);
    expect(brief.status).toBe(200);
    expect(brief.body.data.fullName).toBe('Alex Morgan');
    expect(brief.body.data.reportedDetails).toContain('Asthma');
    expect(brief.body.data.reportedDetails).toContain('Cough for three days');
  });

  it('payment workflow records online reports and cash receipts', async () => {
    const doctor = await loginAs('maya@example.test');
    const patient = await loginAs('alex@example.test');
    const saved = await doctor.put('/api/v1/doctor/payment-settings').send({ upiId: 'demo@bank', feePaise: 50000 });
    expect(saved.status).toBe(200);
    const options = await supertest(app).get('/api/v1/doctors/doc-maya/payment-options');
    expect(options.body.data).toEqual({ feePaise: 50000, onlineAvailable: true });
    const startAt = await firstSlot(patient);
    const online = await patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt, paymentMethod: 'ONLINE' });
    expect(online.status).toBe(201);
    expect(online.body.data.paymentStatus).toBe('PENDING');
    expect(online.body.data.paymentUpiId).toBe('demo@bank');
    const id = online.body.data._id;
    expect((await patient.post(`/api/v1/appointments/${id}/payment/report`)).body.data.paymentStatus).toBe('REPORTED');
    expect((await doctor.post(`/api/v1/appointments/${id}/payment/receive`)).body.data.paymentStatus).toBe('RECEIVED');
    const next = await firstSlot(patient);
    const cash = await patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt: next, paymentMethod: 'CASH' });
    expect(cash.status).toBe(201);
    expect((await doctor.post(`/api/v1/appointments/${cash.body.data._id}/payment/receive`)).body.data.paymentStatus).toBe('RECEIVED');
  });

  it('shows available, booked and unscheduled dates in the monthly calendar', async () => {
    const patient = await loginAs('alex@example.test');
    const startAt = await firstSlot(patient);
    const booking = await patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt });
    expect(booking.status).toBe(201);
    const month = date.slice(0, 7);
    const result = await supertest(app).get(`/api/v1/doctors/doc-maya/availability?month=${month}`);
    expect(result.status).toBe(200);
    const day = result.body.data.days.find(d => d.date === date);
    expect(day.slots.find(s => s.startAt === startAt).state).toBe('BOOKED');
    expect(day.slots.some(s => s.state === 'AVAILABLE')).toBe(true);
    const saturday = DateTime.fromISO(date).plus({ days: 5 }).toISODate();
    if (saturday.startsWith(month)) expect(result.body.data.days.find(d => d.date === saturday).slots).toHaveLength(0);
    expect((await supertest(app).get('/api/v1/doctors/doc-maya/availability?month=invalid')).status).toBe(400);
  });

  it('lists the catalogue and generates future weekday slots', async () => {
    const api = supertest(app);
    const response = await api.get('/api/v1/doctors');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(3);
    expect(slotsForDate(await store.list('schedules'), 'doc-maya', date)).toHaveLength(16);
    const saturday = DateTime.fromISO(date).plus({ days: 5 }).toISODate();
    expect(slotsForDate(await store.list('schedules'), 'doc-maya', saturday)).toHaveLength(0);
    const search = await api.get('/api/v1/doctors?q=maya');
    expect(search.status).toBe(200);
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].fullName).toBe('Dr. Maya Chen');
  });

  it('reserves a slot once under concurrent requests and follows the appointment lifecycle', async () => {
    const patient = await loginAs('alex@example.test');
    const reception = await loginAs('jordan@example.test');
    const doctor = await loginAs('maya@example.test');

    const startAt = await firstSlot(patient);
    const book = () => patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt, reasonForVisit: 'Annual heart checkup' });
    const results = await Promise.all([book(), book()]);
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
    const appointment = results.find(r => r.status === 201).body.data;
    expect(appointment.status).toBe('REQUESTED');
    expect(appointment.reasonForVisit).toBe('Annual heart checkup');

    for (const [status, agent] of [['CONFIRMED', reception], ['CHECKED_IN', reception], ['COMPLETED', doctor]]) {
      const result = await agent.patch(`/api/v1/appointments/${appointment._id}/status`).send({ status });
      expect(result.status).toBe(200);
      expect(result.body.data.status).toBe(status);
    }
    expect((await patient.get('/api/v1/appointments')).body.data).toHaveLength(1);
  });

  it('reschedules and cancels a request, releasing its slot', async () => {
    const patient = await loginAs('alex@example.test');
    const startAt = await firstSlot(patient);
    const created = await patient.post('/api/v1/appointments').send({ doctorId: 'doc-maya', startAt });
    const slots = (await patient.get(`/api/v1/doctors/doc-maya/slots?date=${date}`)).body.data;
    const id = created.body.data._id;
    expect((await patient.patch(`/api/v1/appointments/${id}/reschedule`).send({ startAt: slots[0].startAt })).status).toBe(200);
    expect((await patient.patch(`/api/v1/appointments/${id}/status`).send({ status: 'CANCELLED' })).status).toBe(200);
    const after = (await patient.get(`/api/v1/doctors/doc-maya/slots?date=${date}`)).body.data;
    expect(after.some(s => s.startAt === startAt)).toBe(true);
  });

  it('records catalogue changes and contact enquiries', async () => {
    const admin = await loginAs('taylor@example.test');
    const api = supertest(app);
    const department = await admin.post('/api/v1/admin/departments')
      .send({ name: 'Neurology', slug: 'neurology', description: 'Neurology consultations', isActive: true });
    expect(department.status).toBe(201);
    expect((await api.get('/api/v1/departments/neurology')).status).toBe(200);
    expect((await admin.get('/api/v1/admin/audit')).body.data[0].action).toBe('DEPARTMENT_CREATED');
    expect((await api.post('/api/v1/contact').send({ name: 'Visitor', email: 'visitor@example.test', message: 'A clinic enquiry' })).status).toBe(201);
    const enquiries = await admin.get('/api/v1/admin/enquiries');
    expect(enquiries.status).toBe(200);
    expect(enquiries.body.data[0].email).toBe('visitor@example.test');
    expect(enquiries.body.data[0].message).toBe('A clinic enquiry');
  });

  it('registers a patient with bcrypt password and validates form inputs', async () => {
    const agent = supertest.agent(app);
    const result = await agent.post('/api/v1/auth/register').send({ fullName: 'New Patient', email: 'new@example.test', password: TEST_PASSWORD });
    expect(result.status).toBe(201);
    expect(result.body.data.user.passwordHash).toBeUndefined();
    const profile = await agent.get('/api/v1/profile');
    expect(profile.status).toBe(200);
    expect(profile.body.data.profile.userId).toBe(result.body.data.user._id);
    expect((await supertest(app).post('/api/v1/contact').send({})).status).toBe(400);
  });

  it('limits weekly availability to its effective date range', async () => {
    const admin = await loginAs('taylor@example.test');
    const api = supertest(app);
    const nextMonday = DateTime.fromISO(date).plus({ weeks: 1 }).toISODate();
    const schedule = [{
      dayOfWeek: 1, startTime: '09:00', endTime: '10:00', slotDurationMinutes: 30,
      isActive: true, effectiveFrom: nextMonday, effectiveTo: nextMonday
    }];
    const save = await admin.put('/api/v1/admin/doctors/doc-maya/schedule').send(schedule);
    expect(save.status).toBe(200);
    const before = await api.get(`/api/v1/doctors/doc-maya/slots?date=${date}`);
    const during = await api.get(`/api/v1/doctors/doc-maya/slots?date=${nextMonday}`);
    expect(before.body.data).toHaveLength(0);
    expect(during.body.data).toHaveLength(2);
    const invalid = await admin.put('/api/v1/admin/doctors/doc-maya/schedule')
      .send([{ ...schedule[0], effectiveTo: date }]);
    expect(invalid.status).toBe(400);
  });
});
