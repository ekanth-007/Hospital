const operations = [
  ['get', '/admin/overview', 'Read hospital dashboard totals and activity'],
  ['get', '/admin/billing', 'List consultation bills'],
  ['patch', '/admin/billing/{id}', 'Update a bill or record receipt', 'BillUpdate'],
  ['post', '/admin/notifications', 'Send a patient portal alert', 'Notification'],
  ['get', '/patient/notifications', 'List patient alerts'],
  ['post', '/patient/notifications/{id}/read', 'Mark an alert as read'],
  ['get', '/health', 'Service status'],
  ['post', '/auth/register', 'Register a patient account', 'Register'],
  ['post', '/auth/login', 'Authenticate and start a session', 'Login'],
  ['post', '/auth/logout', 'Clear the active session'],
  ['get', '/auth/me', 'Read the authenticated user'],
  ['get', '/departments', 'List active departments'],
  ['get', '/departments/{slug}', 'Read a department'],
  ['get', '/doctors', 'Search public doctors'],
  ['get', '/doctors/{id}', 'Read a public doctor'],
  ['get', '/doctors/{id}/slots', 'List available times'],
  ['get', '/doctors/{id}/availability', 'Read monthly availability and occupied times'],
  ['get', '/doctors/{id}/payment-options', 'Read consultation fee and available payment methods'],
  ['get', '/doctor/payment-settings', 'Read the doctor payment settings'],
  ['put', '/doctor/payment-settings', 'Save consultation fee and UPI ID', 'PaymentSettings'],
  ['get', '/content/{slug}', 'Read published content'],
  ['post', '/contact', 'Record an enquiry', 'Contact'],
  ['get', '/reviews', 'List public hospital and doctor reviews'],
  ['get', '/patient/reviews', 'List your reviews'],
  ['post', '/patient/reviews', 'Submit a review', 'Review'],
  ['get', '/profile', 'Read authenticated profile'],
  ['patch', '/profile', 'Update authenticated patient profile', 'Profile'],
  ['get', '/appointments', 'List authorized appointments'],
  ['post', '/appointments', 'Request a visit', 'Appointment'],
  ['get', '/appointments/{id}', 'Read an authorized appointment'],
  ['get', '/appointments/{id}/patient-brief', 'Read patient details for the assigned doctor'],
  ['post', '/appointments/{id}/payment/report', 'Report an online payment'],
  ['post', '/appointments/{id}/payment/receive', 'Record payment received by the doctor'],
  ['patch', '/appointments/{id}/status', 'Update appointment status', 'Status'],
  ['patch', '/appointments/{id}/reschedule', 'Move an appointment', 'Reschedule'],
  ['get', '/reception/patients', 'List patients (reception/admin)'],
  ['post', '/reception/patients', 'Register a patient (reception/admin)', 'ReceptionPatient'],
  ['get', '/admin/departments', 'List departments (admin)'],
  ['post', '/admin/departments', 'Create a department (admin)', 'Department'],
  ['patch', '/admin/departments/{id}', 'Update a department (admin)', 'Department'],
  ['get', '/admin/doctors', 'List doctors (admin)'],
  ['post', '/admin/doctors', 'Create a doctor (admin)', 'Doctor'],
  ['patch', '/admin/doctors/{id}', 'Update a doctor (admin)', 'Doctor'],
  ['get', '/admin/doctors/{id}/schedule', 'Read weekly availability (admin)'],
  ['put', '/admin/doctors/{id}/schedule', 'Replace weekly availability (admin)', 'Schedule'],
  ['get', '/admin/users', 'List accounts (admin)'],
  ['post', '/admin/users', 'Create a staff account (admin)', 'Staff'],
  ['patch', '/admin/users/{id}', 'Change account status (admin)', 'AccountStatus'],
  ['get', '/admin/content', 'List content pages (admin)'],
  ['put', '/admin/content/{slug}', 'Save a content page (admin)', 'Content'],
  ['get', '/admin/audit', 'List activity events (admin)'],
  ['get', '/admin/enquiries', 'List enquiries (admin)'],
  ['post', '/admin/enquiries/{id}/approve', 'Approve an enquiry (admin)'],
  ['post', '/admin/enquiries/{id}/reply', 'Send an approved enquiry reply (admin)', 'EnquiryReply']
];
const string = { type: 'string' };
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required });
const ref = name => ({ $ref: `#/components/schemas/${name}` });
const schemas = {
  Register: object({ fullName: string, email: { type: 'string', format: 'email' }, password: string }),
  Login: object({ email: { type: 'string', format: 'email' }, password: string }),
  ReceptionPatient: object({ fullName: string, email: { type: 'string', format: 'email' }, password: string, phone: string, dateOfBirth: { type: 'string', format: 'date' } }, ['fullName', 'email']),
  Contact: object({ name: string, email: { type: 'string', format: 'email' }, message: string }),
  BillUpdate: object({ amountPaise: { type: 'integer', minimum: 1 }, received: { type: 'boolean' } }, []),
  Notification: object({ patientId: string, title: string, message: string }),
  Review: object({ doctorId: string, rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string', minLength: 5, maxLength: 1000 } }, ['rating', 'comment']),
  EnquiryReply: object({ message: { type: 'string', minLength: 5, maxLength: 5000 } }),
  Profile: object({ fullName: string, phone: string, dateOfBirth: { type: 'string', format: 'date' } }, ['fullName']),
  Appointment: object({ doctorId: string, startAt: { type: 'string', format: 'date-time' }, reasonForVisit: string,
    reportedCondition: { type: 'string', maxLength: 80 }, symptoms: { type: 'string', minLength: 5, maxLength: 180 },
    paymentMethod: { type: 'string', enum: ['CASH', 'ONLINE'] } }, ['doctorId', 'startAt']),
  PaymentSettings: object({ upiId: string, feePaise: { type: 'integer', minimum: 1, maximum: 10000000 } }),
  Status: object({ status: { type: 'string', enum: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'REJECTED'] } }),
  Reschedule: object({ startAt: { type: 'string', format: 'date-time' } }),
  Department: object({ name: string, slug: string, description: string, isActive: { type: 'boolean' } }, ['name', 'slug', 'description']),
  Doctor: object({ fullName: string, email: string, password: string, departmentId: string, specialty: string, qualifications: { type: 'array', items: string }, experienceYears: { type: 'integer' }, bio: string, publiclyListed: { type: 'boolean' },
    registrationNumber: string, languages: { type: 'array', items: string }, clinicPhone: string, profileImageUrl: { type: 'string', format: 'uri' },
    feePaise: { type: 'integer', minimum: 1, maximum: 10000000 } }, ['fullName', 'email', 'departmentId', 'specialty', 'experienceYears', 'bio']),
  Schedule: { type: 'array', items: object({ dayOfWeek: { type: 'integer', minimum: 0, maximum: 6 }, startTime: string, endTime: string, slotDurationMinutes: { type: 'integer', enum: [30] }, isActive: { type: 'boolean' }, effectiveFrom: { type: 'string', format: 'date' }, effectiveTo: { type: 'string', format: 'date' } }, ['dayOfWeek', 'startTime', 'endTime', 'slotDurationMinutes', 'isActive']) },
  Staff: object({ fullName: string, email: string, password: string, role: { type: 'string', enum: ['RECEPTIONIST', 'ADMIN'] } }, ['fullName', 'email', 'role']),
  AccountStatus: object({ status: { type: 'string', enum: ['ACTIVE', 'DISABLED'] } }),
  Content: object({ title: string, body: string, published: { type: 'boolean' } })
};
const paths = {};
for (const [method, path, summary, body] of operations) {
  const parameters = [...path.matchAll(/\{(\w+)\}/g)].map(m => ({ name: m[1], in: 'path', required: true, schema: string }));
  if (path.endsWith('/slots')) parameters.push({ name: 'date', in: 'query', required: true, schema: { type: 'string', format: 'date' } });
  if (path.endsWith('/availability')) parameters.push({ name: 'month', in: 'query', required: true, schema: string, description: 'YYYY-MM' });
  if (path === '/doctors') for (const name of ['q', 'departmentId']) parameters.push({ name, in: 'query', schema: string });
  if (path === '/appointments' && method === 'get') for (const name of ['date', 'status', 'doctorId']) parameters.push({ name, in: 'query', schema: string });
  const secured = /^\/(auth\/me|profile|appointments|admin|reception)/.test(path);
  (paths[path] ||= {})[method] = {
    summary,
    parameters,
    ...(secured ? { security: [{ cookieAuth: [] }, { bearerAuth: [] }] } : {}),
    ...(body ? { requestBody: { required: true, content: { 'application/json': { schema: ref(body) } } } } : {}),
    responses: Object.fromEntries([[200, 'Successful operation'], [201, 'Created'], [400, 'Invalid input'], [401, 'Authentication required'], [403, 'Forbidden'], [404, 'Record not found'], [409, 'Record or slot conflict']].map(([status, description]) => [
      status, { description, content: { 'application/json': { schema: object({ success: { type: 'boolean' }, data: {}, message: string, error: object({ code: string, message: string }, ['code', 'message']) }, ['success']) } } }
    ]))
  };
}
export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Harborview Clinic API',
    version: '2.0.0',
    description: 'Authenticated clinic API using JWT sessions (httpOnly cookie or Bearer token), server-side role/owner checks, and AES-256-GCM field encryption.'
  },
  servers: [{ url: '/api/v1' }],
  paths,
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'hv_token' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas
  }
};
