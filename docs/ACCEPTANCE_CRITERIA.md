# Acceptance Criteria
## Hospital & Clinic Management Website

## 1. Public website
- [ ] All approved public pages render without errors.
- [ ] The implemented layout matches the supplied/approved hospital template reference.
- [ ] Navigation works with mouse, touch, and keyboard.
- [ ] Layout has no unintended horizontal overflow at supported viewport sizes.
- [ ] Public doctor and department details show only approved public fields.
- [ ] Contact form validates input and has success/error states.

## 2. Authentication
- [ ] Patient can register with valid required details.
- [ ] Duplicate account identifiers are rejected safely.
- [ ] Valid credentials allow login.
- [ ] Invalid credentials return a generic authentication error.
- [ ] Passwords are never stored in plaintext.
- [ ] Protected API routes reject missing or invalid tokens.
- [ ] Disabled users cannot continue to access protected features.

## 3. Authorization and privacy
- [ ] Patient A cannot read or modify Patient B's appointments or profile.
- [ ] Doctor can access only assigned appointments and approved data.
- [ ] Receptionist cannot access administrator-only user/role management.
- [ ] Admin-only endpoints reject non-admin roles.
- [ ] Sensitive values are excluded from API responses and logs.

## 4. Appointment booking
- [ ] Patient can submit a valid appointment request.
- [ ] Invalid dates, past dates, and unavailable slots are rejected.
- [ ] Concurrent requests cannot confirm the same doctor slot twice.
- [ ] Appointment status transitions follow the documented lifecycle.
- [ ] Patient sees updated appointment status.
- [ ] Staff can filter appointments by date, doctor, and status.

## 5. Management
- [ ] Admin can create, edit, and deactivate departments.
- [ ] Admin can create/update doctor profiles.
- [ ] Admin can configure doctor availability.
- [ ] Admin can activate/disable staff accounts.
- [ ] Privileged changes create audit events.

## 6. Quality and release
- [ ] Unit and API tests cover core business rules.
- [ ] Production build completes successfully.
- [ ] Environment variables are configured outside source control.
- [ ] Production API uses HTTPS and restricted CORS.
- [ ] MongoDB backup/restore plan is documented.
- [ ] Demo environment uses synthetic data only.
- [ ] README setup and deployment instructions are verified.

## 7. Release gate
Do not mark a feature complete merely because its screen exists. Each relevant functional, security, and test criterion must pass.
