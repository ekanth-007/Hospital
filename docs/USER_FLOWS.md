# User Flows
## Hospital & Clinic Management Website

## 1. Visitor books an appointment
1. Visitor opens the home page.
2. Visitor browses departments or doctors.
3. Visitor opens a doctor profile or appointment page.
4. Visitor selects doctor, date, and available time.
5. Visitor enters required contact and appointment details.
6. Client displays validation errors where needed.
7. Server validates doctor schedule and slot availability.
8. System creates a `REQUESTED` appointment.
9. Visitor sees a confirmation/reference number.
10. Staff reviews and confirms, reschedules, or rejects the request.

## 2. Patient account
1. Patient registers with required details.
2. System validates and creates account.
3. Patient signs in.
4. Patient views dashboard and own appointments.
5. Patient opens an appointment to view status.
6. Patient requests cancellation/rescheduling subject to policy.

## 3. Receptionist
1. Receptionist signs in.
2. Dashboard shows today's appointments and pending requests.
3. Receptionist searches or filters appointments.
4. Receptionist opens a request.
5. Receptionist confirms, reschedules, rejects, or marks checked-in.
6. Changes are recorded in audit events where required.

## 4. Doctor
1. Doctor signs in.
2. Doctor views assigned schedule.
3. Doctor opens an assigned appointment.
4. Doctor sees only approved patient details.
5. Doctor updates permitted appointment status.
6. Doctor signs out.

## 5. Administrator
1. Admin signs in with a privileged account.
2. Admin creates or updates departments.
3. Admin creates doctor/staff accounts and assigns roles.
4. Admin configures doctor schedules.
5. Admin reviews operational dashboard.
6. Admin checks audit activity when investigating changes.

## 6. Access-denied flow
1. User requests a protected resource.
2. API checks authentication, role, and resource ownership.
3. If unauthorized, API returns `403` or a privacy-preserving `404`.
4. Frontend displays an access-denied state and does not expose restricted data.
