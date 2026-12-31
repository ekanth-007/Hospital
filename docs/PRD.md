# Product Requirements Document (PRD)
## Hospital & Clinic Management Website

**Status:** Initial planning baseline  
**Version:** 1.0  
**Project type:** Responsive web application  
**Primary stack:** React.js, Node.js, Express.js, MongoDB Atlas, Mongoose

## 1. Product vision
Build a professional hospital and clinic website with an integrated management portal. The public-facing website helps visitors understand the hospital, explore departments and doctors, and request appointments. Authenticated portals support patients, doctors, reception staff, and administrators.

The public website's visual implementation must follow the selected Hospital & Clinic template reference. The reference image/design file is a required implementation input. Do not substitute a different layout or invent a new visual direction. Until the reference is supplied in the project workspace, detailed pixel-level values remain unverified.

## 2. Goals
- Present hospital information clearly on desktop, tablet, and mobile.
- Let patients discover doctors and request appointments online.
- Give staff controlled tools to manage appointments and patient records.
- Give doctors access to their assigned schedule and permitted patient information.
- Give administrators tools to manage users, departments, doctors, schedules, and operational data.
- Protect personal and medical information with role-based access and auditability.

## 3. Non-goals for the initial release
- Emergency dispatch or ambulance tracking.
- Insurance claims processing.
- E-prescriptions or pharmacy fulfillment.
- Laboratory information system integration.
- Video consultation.
- Clinical decision support or automated diagnosis.
- Online payment collection unless explicitly added to scope.
- Migration of existing hospital records.

These can be considered in later phases after legal, operational, and integration requirements are reviewed.

## 4. User groups and roles
### Visitor
Can browse public pages, departments, doctor profiles, contact information, and submit an appointment request.

### Patient
Can register/sign in, manage their profile, request appointments, view appointment status, and view only their own permitted records.

### Doctor
Can sign in, view assigned appointments, view permitted patient details, and update appointment/consultation status. Clinical note functionality is optional and must be approved before implementation.

### Receptionist
Can create and manage patient registrations and appointments, check schedules, and update appointment statuses within assigned permissions.

### Administrator
Can manage users, roles, doctors, departments, schedules, public website content, and system settings. Administrative actions must be auditable.

## 5. Functional requirements
### Public website
- Home page with hero area, hospital introduction, key services, departments, featured doctors, appointment call-to-action, testimonials if supplied, contact details, and footer.
- About page.
- Department listing and department detail pages.
- Doctor listing and doctor profile pages.
- Appointment request form.
- Contact page with enquiry form and location/contact details.
- Responsive navigation and accessible interactive elements.

### Authentication and account
- Patient registration and login.
- Staff/doctor login provisioned by an administrator.
- Secure password hashing.
- JWT-based authentication with access-token expiry.
- Logout and token invalidation strategy.
- Password reset flow using a verified email or other approved channel.
- Role-based route and API authorization.

### Appointment management
- Patient submits appointment request with doctor/department, preferred date, and available time slot.
- Server validates the requested slot and prevents conflicting bookings.
- Appointment has a lifecycle: requested, confirmed, checked-in, completed, cancelled, or rejected.
- Receptionist/admin can confirm, reschedule, cancel, and mark check-in.
- Patient can view their own appointment status.
- Doctor can view assigned appointments.

### Management portal
- Dashboard summaries appropriate to each role.
- CRUD for departments and doctor profiles.
- Doctor availability and schedule management.
- Patient directory with restricted access.
- Appointment search and filtering.
- User and role management for administrators.
- Audit log for sensitive administrative changes.

## 6. Non-functional requirements
- Responsive layout and usable keyboard navigation.
- Server-side validation for every write operation.
- Passwords hashed with Argon2id or bcrypt using a suitable work factor.
- HTTPS in deployed environments.
- Secrets stored in environment variables, never committed.
- Least-privilege access to patient data.
- Rate limiting for authentication and public forms.
- Secure headers, CORS allow-list, and request-size limits.
- Structured error responses without leaking stack traces.
- Backups and restore procedure for production data.
- Logging must avoid passwords, tokens, and unnecessary medical details.
- Performance target: common public pages should load quickly on typical mobile connections; establish measured budgets during implementation.

## 7. Initial release scope
**MVP:** Public pages, patient registration/login, doctor/department catalogue, appointment requests and staff appointment management, role-specific dashboards, admin management, basic audit events.

**Later:** Payments, notifications through SMS/WhatsApp, patient document uploads, advanced reporting, integrations, and clinical records after additional requirements review.

## 8. Assumptions and open decisions
- Project is a demonstration/portfolio build unless a real hospital confirms deployment requirements.
- Hospital name, logo, address, doctors, departments, phone numbers, and images are placeholder content until supplied.
- Appointment slot duration, clinic hours, holidays, and cancellation rules must be confirmed.
- Decide whether patients can book without an account.
- Decide whether clinical notes are in scope. Default: excluded from MVP.
- Decide notification provider and sender credentials before enabling email/SMS.
- Confirm applicable privacy, health-data, retention, and consent requirements before any real patient data is processed.

## 9. Success criteria
- A visitor can find a doctor and submit an appointment request.
- Staff can review and update appointment status.
- Users cannot access another role's restricted pages or another patient's data.
- Admin can manage doctors, departments, and staff accounts.
- Core flows work on mobile and desktop.
- Acceptance criteria in `ACCEPTANCE_CRITERIA.md` pass before release.
