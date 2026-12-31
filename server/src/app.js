import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { ACTIVE, transitions, slotsForDate, slotKey, zone } from './appointments.js';
import { createAuthService, hashPassword, verifyPassword } from './auth.js';
import { openapi } from './openapi.js';
import { buildOverview } from './overview.js';
import { sendEnquiryReply } from './enquiry-mailer.js';

const fail = (status, code, message) => { throw Object.assign(new Error(message), { status, code }); };
const text = z.string().trim().min(1).max(300);
const id = z.string().min(1).max(100);
const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(128);
const localDate = z.string().refine(value => DateTime.fromISO(value, { zone }).toISODate() === value, 'Use a valid YYYY-MM-DD date');

const schemas = {
  register: z.object({ fullName: text, email: z.string().trim().email().max(254), password: passwordSchema }),
  login: z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) }),
  receptionPatient: z.object({
    fullName: text,
    email: z.string().trim().email().max(254),
    password: passwordSchema.optional(),
    phone: z.string().trim().max(30).optional(),
    dateOfBirth: z.union([localDate, z.literal('')]).optional()
  }),
  profile: z.object({
    fullName: text,
    phone: z.string().trim().max(30).optional(),
    dateOfBirth: z.union([localDate, z.literal('')]).optional()
  }),
  appointment: z.object({ doctorId: id, startAt: z.string().datetime(), reasonForVisit: z.string().trim().max(300).optional(),
    reportedCondition: z.string().trim().min(1).max(80).optional(), symptoms: z.string().trim().min(5).max(180).optional(),
    paymentMethod: z.enum(['CASH', 'ONLINE']).default('CASH') }),
  paymentSettings: z.object({ upiId: z.string().trim().max(100).regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/).or(z.literal('')),
    feePaise: z.number().int().min(1).max(10000000) }),
  status: z.object({ status: z.enum(['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'REJECTED']) }),
  contact: z.object({ name: text, email: z.string().trim().email().max(254), message: z.string().trim().min(5).max(2000) }),
  enquiryReply: z.object({ message: z.string().trim().min(5).max(5000) }),
  department: z.object({ name: text, slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), description: text, isActive: z.boolean().default(true) }),
  doctor: z.object({
    fullName: text,
    email: z.string().trim().email().max(254),
    password: passwordSchema.optional(),
    departmentId: id,
    specialty: text,
    qualifications: z.array(text).default([]),
    experienceYears: z.number().int().min(0).max(70),
    bio: text,
    registrationNumber: z.string().trim().max(80).optional(),
    languages: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    clinicPhone: z.string().trim().max(30).optional(),
    profileImageUrl: z.string().trim().max(1000).url().or(z.literal('')).optional(),
    feePaise: z.number().int().min(1).max(10000000).optional(),
    publiclyListed: z.boolean().default(true)
  }),
  schedule: z.object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[03]0$/),
    endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[03]0$/),
    slotDurationMinutes: z.literal(30),
    isActive: z.boolean().default(true),
    effectiveFrom: localDate.optional(),
    effectiveTo: localDate.optional()
  }),
  content: z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), title: text, body: z.string().min(1).max(10000), published: z.boolean() }),
  staff: z.object({
    fullName: text,
    email: z.string().trim().email().max(254),
    password: passwordSchema.optional(),
    role: z.enum(['RECEPTIONIST', 'DOCTOR', 'ADMIN'])
  })
};

const safeUser = user => {
  if (!user) return null;
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    ...(user.createdAt ? { createdAt: user.createdAt } : {}),
    ...(user.updatedAt ? { updatedAt: user.updatedAt } : {})
  };
};

const safePatient = (patient, fullName) => {
  if (!patient) return null;
  return {
    _id: patient._id,
    userId: patient.userId,
    ...(fullName !== undefined ? { fullName } : {}),
    phone: patient.phone || '',
    dateOfBirth: patient.dateOfBirth || ''
  };
};

const safeEnquiry = row => ({
  _id: row._id,
  name: row.name,
  email: row.email,
  message: row.message,
  status: row.status || 'NEW',
  ...(row.approvedAt ? { approvedAt: row.approvedAt } : {}),
  ...(row.repliedAt ? { repliedAt: row.repliedAt } : {}),
  ...(row.createdAt ? { createdAt: row.createdAt } : {})
});

export function createApp(store, options = {}) {
  const isProduction = options.isProduction ?? process.env.NODE_ENV === 'production';
  const isTest = options.isTest ?? process.env.NODE_ENV === 'test';
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET;
  const crypto = options.crypto ?? store.crypto;
  if (!crypto) {
    throw new Error('Encryption service (crypto) is required to start the API');
  }

  const auth = createAuthService({ jwtSecret, store, isProduction });
  const { requireAuth, requireRole } = auth;

  const allowedOrigins = (options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://127.0.0.1:5173,http://localhost:5173')
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true
  }));
  app.use(cookieParser());
  app.use(express.json({ limit: '32kb' }));

  const noopLimiter = (_req, _res, next) => next();
  const authLimiter = isTest ? noopLimiter : rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' } }
  });
  const contactLimiter = isTest ? noopLimiter : rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many enquiries submitted. Please try again later.' } }
  });

  const api = express.Router();
  const ok = (res, data, status = 200) => res.status(status).json({ success: true, data, message: 'Operation completed' });
  const parse = (schema, input) => schema.parse(input);
  const get = async (name, key) => await store.get(name, key) || fail(404, 'NOT_FOUND', 'Record not found');
  const audit = async (user, action, resourceType, resourceId) => store.insert('audit', {
    actorUserId: user._id, action, resourceType, resourceId, occurredAt: new Date().toISOString()
  });

  const findUserByEmail = async email => {
    const emailHash = crypto.blindIndex(email);
    return store.findOne('users', { emailHash });
  };

  const safeDoctor = async doctor => {
    const [owner, department, payment] = await Promise.all([
      store.get('users', doctor.userId),
      store.get('departments', doctor.departmentId),
      store.get('paymentSettings', doctor._id)
    ]);
    const { userId: _ignored, ...publicFields } = doctor;
    return {
      ...publicFields,
      fullName: owner?.fullName ?? 'Doctor',
      feePaise: payment?.feePaise ?? null,
      department
    };
  };
  const saveDoctorFee = async (doctorId, feePaise, fullName) => {
    if (feePaise === undefined) return;
    const existing = await store.get('paymentSettings', doctorId);
    if (existing) await store.update('paymentSettings', doctorId, { feePaise });
    else await store.insert('paymentSettings', { _id: doctorId, doctorId, feePaise, upiId: '', payeeName: fullName });
  };

  const safeAppointment = async appointment => {
    const [patient, doctor] = await Promise.all([
      store.get('patients', appointment.patientId),
      store.get('doctors', appointment.doctorId)
    ]);
    const [patientUser, doctorUser] = await Promise.all([
      patient ? store.get('users', patient.userId) : null,
      doctor ? store.get('users', doctor.userId) : null
    ]);
    const { slotKey: _ignored, ...visible } = appointment;
    return {
      ...visible,
      patientName: patientUser?.fullName,
      doctorName: doctorUser?.fullName
    };
  };

  const available = async (doctorId, date) => {
    const doctor = await get('doctors', doctorId);
    if (!doctor.publiclyListed) fail(404, 'NOT_FOUND', 'Doctor unavailable');
    const [schedules, existing] = await Promise.all([
      store.list('schedules', { doctorId, isActive: true }),
      store.list('appointments', { doctorId, status: { $in: ACTIVE } })
    ]);
    const slots = slotsForDate(schedules, doctorId, date);
    const taken = new Set(existing.map(a => a.startAt));
    return slots.filter(s => !taken.has(s.startAt));
  };

  const resolveSlot = async (doctorId, startAt) => {
    const instant = DateTime.fromISO(startAt, { setZone: true });
    const date = instant.setZone(zone).toISODate();
    const slot = (await available(doctorId, date)).find(s => DateTime.fromISO(s.startAt).toMillis() === instant.toMillis());
    return slot || fail(409, 'SLOT_UNAVAILABLE', 'This time is no longer available');
  };

  const ownerAppointmentFilter = async user => {
    if (user.role === 'PATIENT') {
      const patient = await store.findOne('patients', { userId: user._id });
      return patient ? { patientId: patient._id } : null;
    }
    if (user.role === 'DOCTOR') {
      const doctor = await store.findOne('doctors', { userId: user._id });
      return doctor ? { doctorId: doctor._id } : null;
    }
    return {};
  };

  // --- Public & documentation routes ---
  if (!isProduction) {
    api.get('/openapi.json', (_req, res) => res.json(openapi));
  }
  api.get('/health', (_req, res) => ok(res, { status: 'ok', timezone: zone }));

  // --- Authentication routes ---
  api.post('/auth/register', authLimiter, async (req, res) => {
    const input = parse(schemas.register, req.body);
    const email = input.email.toLowerCase();
    if (await findUserByEmail(email)) fail(409, 'DUPLICATE', 'Email already exists');
    const passwordHash = await hashPassword(input.password);
    const user = await store.insert('users', {
      fullName: input.fullName,
      email,
      passwordHash,
      role: 'PATIENT',
      status: 'ACTIVE'
    });
    await store.insert('patients', { userId: user._id });
    const token = auth.signToken(user);
    auth.setAuthCookie(res, token);
    ok(res, { user: safeUser(user) }, 201);
  });

  api.post('/auth/login', authLimiter, async (req, res) => {
    const input = parse(schemas.login, req.body);
    const user = await findUserByEmail(input.email.toLowerCase());
    if (!user || user.status !== 'ACTIVE' || !(await verifyPassword(input.password, user.passwordHash))) {
      fail(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    const token = auth.signToken(user);
    auth.setAuthCookie(res, token);
    ok(res, { user: safeUser(user) });
  });

  api.post('/auth/logout', (_req, res) => {
    auth.clearAuthCookie(res);
    ok(res, { loggedOut: true });
  });

  api.get('/auth/me', requireAuth, (req, res) => {
    ok(res, { user: safeUser(req.user) });
  });

  // --- Public catalogue routes ---
  api.get('/departments', async (_req, res) => ok(res, await store.list('departments', { isActive: true })));
  api.get('/departments/:slug', async (req, res) => {
    const row = await store.findOne('departments', { slug: req.params.slug, isActive: true });
    ok(res, row || fail(404, 'NOT_FOUND', 'Department not found'));
  });
  api.get('/doctors', async (req, res) => {
    const filter = { publiclyListed: true };
    if (req.query.departmentId) filter.departmentId = String(req.query.departmentId);
    const rows = await store.list('doctors', filter);
    const doctors = await Promise.all(rows.map(safeDoctor));
    const q = String(req.query.q || '').toLowerCase();
    ok(res, doctors.filter(d => `${d.fullName} ${d.specialty}`.toLowerCase().includes(q)));
  });
  api.get('/doctors/:id/slots', async (req, res) => ok(res, await available(req.params.id, String(req.query.date || ''))));
  api.get('/doctors/:id/payment-options', async (req, res) => {
    await store.findOne('doctors', { _id: req.params.id, publiclyListed: true }) || fail(404, 'NOT_FOUND', 'Doctor not found');
    const settings = await store.get('paymentSettings', req.params.id);
    ok(res, { feePaise: settings?.feePaise ?? null, onlineAvailable: !!settings?.upiId });
  });
  api.get('/doctor/payment-settings', requireAuth, requireRole('DOCTOR'), async (req, res) => {
    const doctor = await store.findOne('doctors', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Doctor profile missing');
    ok(res, await store.get('paymentSettings', doctor._id));
  });
  api.put('/doctor/payment-settings', requireAuth, requireRole('DOCTOR'), async (req, res) => {
    const input = parse(schemas.paymentSettings, req.body);
    const doctor = await store.findOne('doctors', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Doctor profile missing');
    const details = { ...input, doctorId: doctor._id, payeeName: req.user.fullName };
    const existing = await store.get('paymentSettings', doctor._id);
    const row = existing ? await store.update('paymentSettings', doctor._id, details)
      : await store.insert('paymentSettings', { _id: doctor._id, ...details });
    await audit(req.user, 'PAYMENT_SETTINGS_UPDATED', 'doctors', doctor._id);
    ok(res, row);
  });
  api.get('/doctors/:id/availability', async (req, res) => {
    const doctor = await store.findOne('doctors', { _id: req.params.id, publiclyListed: true });
    if (!doctor) fail(404, 'NOT_FOUND', 'Doctor not found');
    const month = String(req.query.month || '');
    const first = DateTime.fromISO(`${month}-01`, { zone });
    if (!/^\d{4}-\d{2}$/.test(month) || !first.isValid || first.toFormat('yyyy-MM') !== month) {
      fail(400, 'VALIDATION_ERROR', 'Choose a valid month');
    }
    const [schedules, appointments] = await Promise.all([
      store.list('schedules', { doctorId: doctor._id, isActive: true }),
      store.list('appointments', { doctorId: doctor._id, status: { $in: ACTIVE } })
    ]);
    const taken = new Set(appointments.map(a => a.startAt));
    const now = DateTime.now().setZone(zone);
    const days = Array.from({ length: first.daysInMonth }, (_, i) => {
      const day = first.plus({ days: i });
      const date = day.toISODate();
      const slots = slotsForDate(schedules, doctor._id, date, day.minus({ milliseconds: 1 })).map(slot => ({
        ...slot,
        state: DateTime.fromISO(slot.startAt) <= now ? 'PAST' : taken.has(slot.startAt) ? 'BOOKED' : 'AVAILABLE'
      }));
      return { date, slots };
    });
    ok(res, { month, timezone: zone, days });
  });
  api.get('/doctors/:id', async (req, res) => {
    const doctor = await store.findOne('doctors', { _id: req.params.id, publiclyListed: true });
    if (!doctor) fail(404, 'NOT_FOUND', 'Doctor not found');
    ok(res, await safeDoctor(doctor));
  });
  api.get('/content/:slug', async (req, res) => {
    const row = await store.findOne('content', { slug: req.params.slug, published: true });
    ok(res, row || fail(404, 'NOT_FOUND', 'Page not found'));
  });
  api.post('/contact', contactLimiter, async (req, res) => {
    await store.insert('enquiries', { ...parse(schemas.contact, req.body), status: 'NEW' });
    ok(res, { received: true }, 201);
  });
  api.get('/patient/reviews', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const patient = await store.findOne('patients', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Patient profile missing');
    const rows = await store.list('reviews', { patientId: patient._id });
    ok(res, rows.map(({ _id, doctorId, rating, comment, createdAt }) => ({ _id, doctorId, rating, comment, createdAt })));
  });
  api.post('/patient/reviews', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const input = parse(z.object({
      doctorId: id.optional(), rating: z.number().int().min(1).max(5), comment: z.string().trim().min(5).max(1000)
    }), req.body);
    const patient = await store.findOne('patients', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Patient profile missing');
    if (input.doctorId) {
      const visit = await store.findOne('appointments', { patientId: patient._id, doctorId: input.doctorId, status: 'COMPLETED' });
      if (!visit) fail(400, 'VISIT_REQUIRED', 'A completed visit is required to review a doctor.');
    }
    const row = await store.insert('reviews', { ...input, patientId: patient._id });
    ok(res, { _id: row._id, doctorId: row.doctorId, rating: row.rating, comment: row.comment }, 201);
  });
  api.get('/reviews', async (req, res) => {
    const rows = await store.list('reviews', req.query.doctorId ? { doctorId: String(req.query.doctorId) } : {});
    ok(res, rows.map(({ _id, doctorId, rating, comment, createdAt }) => ({ _id, doctorId, rating, comment, createdAt })));
  });

  // --- Authenticated profile routes (owner-only via verified JWT) ---
  api.get('/profile', requireAuth, async (req, res) => {
    const profile = await store.findOne('patients', { userId: req.user._id });
    ok(res, { user: safeUser(req.user), profile: profile ? safePatient(profile, req.user.fullName) : null });
  });
  api.patch('/profile', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const input = parse(schemas.profile, req.body);
    const profile = await store.findOne('patients', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Patient profile missing');
    await store.update('users', req.user._id, { fullName: input.fullName });
    const patch = {};
    if (input.phone !== undefined) patch.phone = input.phone;
    if (input.dateOfBirth !== undefined) patch.dateOfBirth = input.dateOfBirth;
    if (Object.keys(patch).length) {
      await store.update('patients', profile._id, patch, { userId: req.user._id });
    }
    ok(res, { updated: true });
  });

  // --- Authenticated appointment routes (DB-level owner filter) ---
  api.post('/appointments', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const input = parse(schemas.appointment, req.body);
    const patient = await store.findOne('patients', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Patient profile missing');
    const doctor = await get('doctors', input.doctorId);
    const slot = await resolveSlot(doctor._id, input.startAt);
    const payment = await store.get('paymentSettings', doctor._id);
    if (input.paymentMethod === 'ONLINE' && !payment?.upiId) fail(400, 'PAYMENT_UNAVAILABLE', 'Online payment is not available for this doctor');
    const row = await store.insert('appointments', {
      patientId: patient._id,
      doctorId: doctor._id,
      departmentId: doctor.departmentId,
      startAt: slot.startAt,
      endAt: slot.endAt,
      status: 'REQUESTED',
      slotKey: slotKey(doctor._id, slot.startAt),
      reference: `HV-${randomUUID().slice(0, 8).toUpperCase()}`,
        reasonForVisit: input.symptoms
          ? `Reported condition: ${input.reportedCondition || 'Not known / not diagnosed'}\nSymptoms: ${input.symptoms}`
          : input.reasonForVisit || '',
      paymentMethod: input.paymentMethod,
      paymentStatus: 'PENDING',
      ...(payment ? { paymentAmountPaise: payment.feePaise } : {}),
      ...(input.paymentMethod === 'ONLINE' ? { paymentUpiId: payment.upiId, paymentPayeeName: payment.payeeName } : {})
    });
    ok(res, await safeAppointment(row), 201);
  });

  api.get('/appointments', requireAuth, async (req, res) => {
    const ownerFilter = await ownerAppointmentFilter(req.user);
    if (!ownerFilter) return ok(res, []);
    const filter = { ...ownerFilter };
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.doctorId && ['RECEPTIONIST', 'ADMIN'].includes(req.user.role)) {
      filter.doctorId = String(req.query.doctorId);
    }
    let rows = await store.list('appointments', filter);
    if (req.query.date) {
      const targetDate = String(req.query.date);
      rows = rows.filter(a => DateTime.fromISO(a.startAt).setZone(zone).toISODate() === targetDate);
    }
    ok(res, await Promise.all(rows.sort((a, b) => a.startAt.localeCompare(b.startAt)).map(safeAppointment)));
  });

  api.get('/appointments/:id', requireAuth, async (req, res) => {
    const ownerFilter = await ownerAppointmentFilter(req.user);
    if (!ownerFilter) fail(404, 'NOT_FOUND', 'Appointment not found');
    const row = await store.findOne('appointments', { _id: req.params.id, ...ownerFilter });
    if (!row) fail(404, 'NOT_FOUND', 'Appointment not found');
    ok(res, await safeAppointment(row));
  });
  api.get('/appointments/:id/patient-brief', requireAuth, requireRole('DOCTOR'), async (req, res) => {
    const owner = await ownerAppointmentFilter(req.user);
    const row = owner && await store.findOne('appointments', { _id: req.params.id, ...owner });
    if (!row) fail(404, 'NOT_FOUND', 'Appointment not found');
    const patient = await store.get('patients', row.patientId);
    const account = patient && await store.get('users', patient.userId);
    ok(res, {
      fullName: account?.fullName || '',
      email: account?.email || '',
      phone: patient?.phone || '',
      dateOfBirth: patient?.dateOfBirth || '',
      reportedDetails: row.reasonForVisit || ''
    });
  });
  api.post('/appointments/:id/payment/report', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const owner = await ownerAppointmentFilter(req.user);
    const row = owner && await store.findOne('appointments', { _id: req.params.id, ...owner });
    if (!row) fail(404, 'NOT_FOUND', 'Appointment not found');
    if (row.paymentMethod !== 'ONLINE' || row.paymentStatus !== 'PENDING' || ['CANCELLED','REJECTED'].includes(row.status)) {
      fail(409, 'PAYMENT_UNAVAILABLE', 'Payment reporting is unavailable');
    }
    const updated = await store.update('appointments', row._id, { paymentStatus: 'REPORTED' }, { ...owner, paymentStatus: 'PENDING', status: row.status });
    if (!updated) fail(409, 'APPOINTMENT_CHANGED', 'Appointment changed. Refresh and try again.');
    ok(res, await safeAppointment(updated));
  });
  api.post('/appointments/:id/payment/receive', requireAuth, requireRole('DOCTOR'), async (req, res) => {
    const owner = await ownerAppointmentFilter(req.user);
    const row = owner && await store.findOne('appointments', { _id: req.params.id, ...owner });
    if (!row) fail(404, 'NOT_FOUND', 'Appointment not found');
    if (!row.paymentMethod || !['PENDING','REPORTED'].includes(row.paymentStatus) || ['CANCELLED','REJECTED'].includes(row.status)) {
      fail(409, 'PAYMENT_UNAVAILABLE', 'Payment confirmation is unavailable');
    }
    const updated = await store.update('appointments', row._id, { paymentStatus: 'RECEIVED' }, { ...owner, paymentStatus: row.paymentStatus, status: row.status });
    if (!updated) fail(409, 'APPOINTMENT_CHANGED', 'Appointment changed. Refresh and try again.');
    await audit(req.user, 'PAYMENT_MARKED_RECEIVED', 'appointments', row._id);
    ok(res, await safeAppointment(updated));
  });

  api.patch('/appointments/:id/status', requireAuth, async (req, res) => {
    const { status } = parse(schemas.status, req.body);
    const ownerFilter = await ownerAppointmentFilter(req.user);
    if (!ownerFilter) fail(404, 'NOT_FOUND', 'Appointment not found');
    const row = await store.findOne('appointments', { _id: req.params.id, ...ownerFilter });
    if (!row) fail(404, 'NOT_FOUND', 'Appointment not found');

    if (req.user.role === 'PATIENT') {
      if (row.status !== 'REQUESTED' || status !== 'CANCELLED') {
        fail(403, 'FORBIDDEN', 'Staff assistance is required for this change');
      }
    } else if (req.user.role === 'DOCTOR') {
      if (status !== 'COMPLETED') {
        fail(403, 'FORBIDDEN', 'Doctors can only mark assigned appointments as completed');
      }
    } else if (['RECEPTIONIST', 'ADMIN'].includes(req.user.role)) {
      if (status === 'COMPLETED') {
        fail(403, 'FORBIDDEN', 'Only the assigned doctor can complete an appointment');
      }
    } else {
      fail(403, 'FORBIDDEN', 'Insufficient permissions');
    }

    if (!transitions[row.status]?.includes(status)) {
      fail(409, 'INVALID_TRANSITION', 'Status transition unavailable');
    }
    const updated = await store.update(
      'appointments',
      row._id,
      { status, ...(ACTIVE.includes(status) ? {} : { slotKey: null }) },
      { ...ownerFilter, status: row.status, startAt: row.startAt }
    );
    if (!updated) fail(409, 'APPOINTMENT_CHANGED', 'Appointment changed. Refresh and try again.');
    await audit(req.user, `APPOINTMENT_${status}`, 'appointments', row._id);
    ok(res, await safeAppointment(updated));
  });

  api.patch('/appointments/:id/reschedule', requireAuth, async (req, res) => {
    if (req.user.role === 'DOCTOR') {
      fail(403, 'FORBIDDEN', 'Doctors cannot reschedule appointments');
    }
    const { startAt } = parse(z.object({ startAt: z.string().datetime() }), req.body);
    const ownerFilter = await ownerAppointmentFilter(req.user);
    if (!ownerFilter) fail(404, 'NOT_FOUND', 'Appointment not found');
    const row = await store.findOne('appointments', { _id: req.params.id, ...ownerFilter });
    if (!row) fail(404, 'NOT_FOUND', 'Appointment not found');

    if (req.user.role === 'PATIENT' && row.status !== 'REQUESTED') {
      fail(403, 'FORBIDDEN', 'Staff assistance is required to reschedule this appointment');
    }
    if (!['REQUESTED', 'CONFIRMED'].includes(row.status)) {
      fail(409, 'INVALID_TRANSITION', 'Rescheduling unavailable');
    }
    const slot = await resolveSlot(row.doctorId, startAt);
    const updated = await store.update(
      'appointments',
      row._id,
      { startAt: slot.startAt, endAt: slot.endAt, slotKey: slotKey(row.doctorId, slot.startAt) },
      { ...ownerFilter, status: row.status, startAt: row.startAt }
    );
    if (!updated) fail(409, 'APPOINTMENT_CHANGED', 'Appointment changed. Refresh and try again.');
    await audit(req.user, 'APPOINTMENT_RESCHEDULED', 'appointments', row._id);
    ok(res, await safeAppointment(updated));
  });

  // --- Admin-only routes ---
  const adminOnly = [requireAuth, requireRole('ADMIN')];
  api.get('/admin/billing', ...adminOnly, async (_req, res) => {
    const rows = await store.list('appointments');
    const bills = await Promise.all(rows.filter(a => !['CANCELLED','REJECTED'].includes(a.status)).map(async a => {
      const visit = await safeAppointment(a);
      return { _id: a._id, reference: a.reference, patientName: visit.patientName, doctorName: visit.doctorName,
        startAt: a.startAt, amountPaise: a.paymentAmountPaise ?? null, method: a.paymentMethod, status: a.paymentStatus };
    }));
    ok(res, bills);
  });
  api.patch('/admin/billing/:id', ...adminOnly, async (req, res) => {
    const input = parse(z.object({
      amountPaise: z.number().int().min(1).max(10000000).optional(),
      received: z.boolean().optional()
    }).refine(v => v.amountPaise !== undefined || v.received === true, 'Choose a billing change'), req.body);
    const row = await get('appointments', req.params.id);
    if (['CANCELLED','REJECTED'].includes(row.status) || row.paymentStatus === 'RECEIVED') {
      fail(409, 'BILL_UNAVAILABLE', 'This bill can no longer be changed.');
    }
    if (input.received && !(input.amountPaise || row.paymentAmountPaise)) fail(400, 'AMOUNT_REQUIRED', 'Set an amount first.');
    const patch = {};
    if (input.amountPaise !== undefined) patch.paymentAmountPaise = input.amountPaise;
    if (input.received) patch.paymentStatus = 'RECEIVED';
    const updated = await store.update('appointments', row._id, patch, { paymentStatus: row.paymentStatus });
    if (!updated) fail(409, 'BILL_CHANGED', 'Bill changed. Refresh and try again.');
    await audit(req.user, 'BILL_UPDATED', 'appointments', row._id);
    ok(res, { updated: true });
  });
  api.post('/admin/notifications', ...adminOnly, async (req, res) => {
    const input = parse(z.object({
      patientId: id, title: z.string().trim().min(1).max(100), message: z.string().trim().min(5).max(500)
    }), req.body);
    await get('patients', input.patientId);
    const row = await store.insert('notifications', input);
    ok(res, { _id: row._id }, 201);
  });
  api.get('/patient/notifications', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const patient = await store.findOne('patients', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Patient profile missing');
    ok(res, await store.list('notifications', { patientId: patient._id }));
  });
  api.post('/patient/notifications/:id/read', requireAuth, requireRole('PATIENT'), async (req, res) => {
    const patient = await store.findOne('patients', { userId: req.user._id }) || fail(404, 'NOT_FOUND', 'Patient profile missing');
    const row = await store.update('notifications', req.params.id, { readAt: new Date().toISOString() }, { patientId: patient._id });
    if (!row) fail(404, 'NOT_FOUND', 'Notification not found');
    ok(res, { read: true });
  });

  api.get('/admin/overview', ...adminOnly, async (_req, res) => {
    const names = ['appointments','patients','doctors','departments','schedules','paymentSettings','enquiries','audit'];
    const rows = await Promise.all(names.map(name => store.list(name)));
    const overview = buildOverview(Object.fromEntries(names.map((name, i) => [name, rows[i]])));
    overview.upcoming = await Promise.all(overview.upcoming.map(async item => {
      const doctor = rows[2].find(d => d._id === item.doctorId);
      const account = doctor && await store.get('users', doctor.userId);
      return { ...item, doctorName: account?.fullName || 'Doctor' };
    }));
    ok(res, overview);
  });

  api.post('/admin/departments', ...adminOnly, async (req, res) => {
    const row = await store.insert('departments', parse(schemas.department, req.body));
    await audit(req.user, 'DEPARTMENT_CREATED', 'departments', row._id);
    ok(res, row, 201);
  });
  api.get('/admin/departments', ...adminOnly, async (_req, res) => {
    ok(res, await store.list('departments'));
  });
  api.get('/admin/doctors', ...adminOnly, async (_req, res) => {
    ok(res, await Promise.all((await store.list('doctors')).map(safeDoctor)));
  });
  api.patch('/admin/departments/:id', ...adminOnly, async (req, res) => {
    await get('departments', req.params.id);
    const row = await store.update('departments', req.params.id, parse(schemas.department.partial(), req.body));
    await audit(req.user, 'DEPARTMENT_UPDATED', 'departments', row._id);
    ok(res, row);
  });
  api.post('/admin/doctors', ...adminOnly, async (req, res) => {
    const input = parse(schemas.doctor, req.body);
    await get('departments', input.departmentId);
    const email = input.email.toLowerCase();
    if (await findUserByEmail(email)) fail(409, 'DUPLICATE', 'Email already exists');
    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const account = await store.insert('users', {
      fullName: input.fullName,
      email,
      ...(passwordHash ? { passwordHash } : {}),
      role: 'DOCTOR',
      status: 'ACTIVE'
    });
    const { fullName: _name, email: _email, password: _password, feePaise, ...details } = input;
    const row = await store.insert('doctors', { ...details, userId: account._id });
    await saveDoctorFee(row._id, feePaise, input.fullName);
    await audit(req.user, 'DOCTOR_CREATED', 'doctors', row._id);
    ok(res, await safeDoctor(row), 201);
  });
  api.patch('/admin/doctors/:id', ...adminOnly, async (req, res) => {
    const doctor = await get('doctors', req.params.id);
    const input = parse(schemas.doctor.omit({ email: true, password: true }).partial(), req.body);
    if (input.departmentId) await get('departments', input.departmentId);
    const { fullName, feePaise, ...details } = input;
    if (fullName) await store.update('users', doctor.userId, { fullName });
    const row = await store.update('doctors', doctor._id, details);
    if (feePaise !== undefined) {
      const account = await store.get('users', doctor.userId);
      await saveDoctorFee(doctor._id, feePaise, fullName || account?.fullName || 'Doctor');
    }
    await audit(req.user, 'DOCTOR_UPDATED', 'doctors', row._id);
    ok(res, await safeDoctor(row));
  });
  api.get('/admin/doctors/:id/schedule', ...adminOnly, async (req, res) => {
    await get('doctors', req.params.id);
    ok(res, await store.list('schedules', { doctorId: req.params.id }));
  });
  api.put('/admin/doctors/:id/schedule', ...adminOnly, async (req, res) => {
    await get('doctors', req.params.id);
    const items = parse(z.array(schemas.schedule).max(7), req.body);
    if (new Set(items.map(s => s.dayOfWeek)).size !== items.length || items.some(s => s.startTime >= s.endTime || s.effectiveFrom && s.effectiveTo && s.effectiveFrom > s.effectiveTo)) {
      fail(400, 'VALIDATION_ERROR', 'Use valid time and effective date ranges, with one range per weekday');
    }
    const existing = await store.list('schedules', { doctorId: req.params.id });
    for (const old of existing) await store.update('schedules', old._id, { isActive: false });
    const result = [];
    for (const item of items) result.push(await store.insert('schedules', { ...item, doctorId: req.params.id }));
    await audit(req.user, 'SCHEDULE_UPDATED', 'doctors', req.params.id);
    ok(res, result);
  });
  api.get('/admin/users', ...adminOnly, async (_req, res) => {
    ok(res, (await store.list('users')).map(safeUser));
  });
  api.post('/admin/users', ...adminOnly, async (req, res) => {
    const input = parse(schemas.staff, req.body);
    if (input.role === 'DOCTOR') fail(400, 'USE_DOCTOR_FORM', 'Create doctors through the doctor form');
    const email = input.email.toLowerCase();
    if (await findUserByEmail(email)) fail(409, 'DUPLICATE', 'Email already exists');
    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const row = await store.insert('users', {
      fullName: input.fullName,
      email,
      ...(passwordHash ? { passwordHash } : {}),
      role: input.role,
      status: 'ACTIVE'
    });
    await audit(req.user, 'USER_CREATED', 'users', row._id);
    ok(res, safeUser(row), 201);
  });
  api.patch('/admin/users/:id', ...adminOnly, async (req, res) => {
    await get('users', req.params.id);
    const input = parse(z.object({ status: z.enum(['ACTIVE', 'DISABLED']) }), req.body);
    if (req.user._id === req.params.id && input.status === 'DISABLED') {
      fail(400, 'SELF_DISABLE', 'Select another administrator to disable this account');
    }
    const row = await store.update('users', req.params.id, input);
    await audit(req.user, 'USER_STATUS_UPDATED', 'users', row._id);
    ok(res, safeUser(row));
  });
  api.get('/admin/content', ...adminOnly, async (_req, res) => {
    ok(res, await store.list('content'));
  });
  api.put('/admin/content/:slug', ...adminOnly, async (req, res) => {
    const input = parse(schemas.content, { ...req.body, slug: req.params.slug });
    const existing = await store.findOne('content', { slug: input.slug });
    const row = existing ? await store.update('content', existing._id, input) : await store.insert('content', input);
    await audit(req.user, 'CONTENT_UPDATED', 'content', row._id);
    ok(res, row);
  });
  api.get('/admin/audit', ...adminOnly, async (_req, res) => {
    ok(res, (await store.list('audit')).reverse());
  });
  api.get('/admin/enquiries', ...adminOnly, async (_req, res) => {
    ok(res, (await store.list('enquiries')).map(safeEnquiry));
  });
  api.post('/admin/enquiries/:id/approve', ...adminOnly, async (req, res) => {
    const row = await get('enquiries', req.params.id);
    if (row.status && row.status !== 'NEW') fail(409, 'INVALID_STATUS', 'This enquiry has already been reviewed.');
    const updated = await store.update('enquiries', row._id, { status: 'APPROVED', approvedAt: new Date().toISOString() });
    await audit(req.user, 'ENQUIRY_APPROVED', 'enquiries', row._id);
    ok(res, safeEnquiry(updated));
  });
  api.post('/admin/enquiries/:id/reply', ...adminOnly, async (req, res) => {
    const { message } = parse(schemas.enquiryReply, req.body);
    const row = await get('enquiries', req.params.id);
    if (row.status !== 'APPROVED') fail(409, 'INVALID_STATUS', 'Approve the enquiry before replying.');
    const claimed = await store.update('enquiries', row._id, { status: 'SENDING' }, { status: 'APPROVED' });
    if (!claimed) fail(409, 'INVALID_STATUS', 'This reply is already being processed.');
    try {
      await (options.sendEnquiryReply || sendEnquiryReply)({ to: row.email, name: row.name, message });
    } catch (error) {
      await store.update('enquiries', row._id, { status: 'APPROVED' }, { status: 'SENDING' });
      if (error.code === 'MAIL_NOT_CONFIGURED') fail(503, 'MAIL_NOT_CONFIGURED', 'Email delivery is not configured. Contact the administrator.');
      fail(502, 'MAIL_DELIVERY_FAILED', 'Email could not be sent. Please try again.');
    }
    const updated = await store.update('enquiries', row._id, { status: 'REPLIED', repliedAt: new Date().toISOString() });
    await audit(req.user, 'ENQUIRY_REPLIED', 'enquiries', row._id);
    ok(res, safeEnquiry(updated));
  });

  // --- Reception & Admin routes ---
  const staffOnly = [requireAuth, requireRole('RECEPTIONIST', 'ADMIN')];

  api.post('/reception/patients', ...staffOnly, async (req, res) => {
    const input = parse(schemas.receptionPatient, req.body);
    const email = input.email.toLowerCase();
    if (await findUserByEmail(email)) fail(409, 'DUPLICATE', 'Email already exists');
    const passwordHash = input.password ? await hashPassword(input.password) : undefined;
    const account = await store.insert('users', {
      fullName: input.fullName,
      email,
      ...(passwordHash ? { passwordHash } : {}),
      role: 'PATIENT',
      status: 'ACTIVE'
    });
    const row = await store.insert('patients', {
      userId: account._id,
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth } : {})
    });
    await audit(req.user, 'PATIENT_REGISTERED', 'patients', row._id);
    ok(res, { user: safeUser(account), profile: safePatient(row, account.fullName) }, 201);
  });
  api.get('/reception/patients', ...staffOnly, async (_req, res) => {
    const [patients, users] = await Promise.all([
      store.list('patients'),
      store.list('users', { role: 'PATIENT' })
    ]);
    const names = new Map(users.map(u => [u._id, u.fullName]));
    ok(res, patients.map(p => safePatient(p, names.get(p.userId))));
  });

  app.use('/api/v1', api);
  app.use((_req, _res, next) => next(Object.assign(new Error('Route not found'), { status: 404, code: 'NOT_FOUND' })));
  app.use((error, req, res, _next) => {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Please check the submitted fields', fields: error.flatten().fieldErrors } });
    }
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        error: {
          code: req.path.includes('/appointments') ? 'SLOT_UNAVAILABLE' : 'CONFLICT',
          message: 'This record or time slot already exists'
        }
      });
    }
    const status = error.status || 500;
    res.status(status).json({
      success: false,
      error: {
        code: error.code || 'INTERNAL_ERROR',
        message: status < 500 ? error.message : 'An unexpected error occurred'
      }
    });
  });
  return app;
}
