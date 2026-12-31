# System Architecture
## Hospital & Clinic Management Website

## 1. High-level components
- **React public application:** marketing pages, doctor/department discovery, appointment request.
- **React portal application areas:** patient, doctor, receptionist, administrator.
- **Express API:** authentication, authorization, validation, business logic, and response formatting.
- **MongoDB Atlas:** users, profiles, doctors, departments, schedules, appointments, and audit events.
- **External services (optional):** email/SMS provider and object storage. These are not assumed active until selected.

## 2. Backend request flow
1. Client sends HTTPS request.
2. Express applies security headers, CORS, rate limits, and JSON parsing.
3. Route applies authentication where required.
4. Authorization middleware checks role and resource ownership.
5. Validator checks request shape and constraints.
6. Controller calls a service.
7. Service applies business rules and uses Mongoose models.
8. API returns a consistent JSON response.
9. Sensitive administrative actions create audit events.

## 3. Backend module boundaries
- `auth`: registration, login, logout strategy, password reset.
- `users`: user accounts and roles.
- `patients`: patient profile and permitted patient data.
- `doctors`: doctor profile and availability.
- `departments`: department catalogue.
- `schedules`: clinic hours and doctor availability.
- `appointments`: slot validation and appointment lifecycle.
- `content`: public website content.
- `audit`: administrative and sensitive access events.

## 4. Authorization model
Roles: `PATIENT`, `DOCTOR`, `RECEPTIONIST`, `ADMIN`.

Authorization is enforced on the server, not only by hiding UI controls. Patients may access only their own records. Doctors may access only assigned appointments and approved patient details. Receptionists receive operational access but not unrestricted administrative privileges. Admin privileges should be limited to trusted accounts.

## 5. Appointment concurrency
A slot must not be confirmed twice. The service must re-check availability at write time, not rely only on a slot list previously displayed in the browser. Use a unique booking key/slot reservation model or a transaction-safe conditional write. Handle duplicate-key/conflict outcomes with a clear `409 SLOT_UNAVAILABLE` response.

## 6. Deployment topology
- React static build hosted on Vercel or equivalent.
- Express API hosted on Render or equivalent.
- MongoDB Atlas cluster with separate databases/credentials for environments.
- HTTPS enforced.
- Production CORS allow-list contains only approved frontend origins.
- Monitoring and backups configured before real use.

## 7. Security and privacy
- TLS in transit and managed encryption at rest.
- Strong password hashing.
- Short-lived access tokens; consider secure, HttpOnly refresh-token cookies if refresh tokens are implemented.
- Never store tokens in logs.
- Validate ownership on every patient-specific request.
- Audit privileged changes.
- Apply retention and deletion rules approved by the hospital.
- Use synthetic demo data for portfolio demonstrations.
- Do not use real patient data in development or screenshots.

## 8. Failure handling
- Standard error envelope.
- Centralized error middleware.
- No stack traces in production responses.
- Retry only safe/idempotent operations.
- Log correlation/request IDs while excluding sensitive payloads.
