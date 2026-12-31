# Database Schema
## Hospital & Clinic Management Website

MongoDB collections are proposed below. Exact fields may evolve after workflow confirmation. All documents should include `createdAt` and `updatedAt` where appropriate.

## 1. `users`
- `_id`: ObjectId
- `fullName`: String, required
- `email`: String, normalized, unique where present
- `phone`: String, optional
- `passwordHash`: String, required for password accounts
- `role`: Enum `PATIENT | DOCTOR | RECEPTIONIST | ADMIN`
- `status`: Enum `ACTIVE | INVITED | DISABLED`
- `lastLoginAt`: Date, optional
- `createdAt`, `updatedAt`: Date

Indexes: unique normalized email; role/status index.

## 2. `patientProfiles`
- `_id`: ObjectId
- `userId`: ObjectId ref `users`, unique
- `dateOfBirth`: Date, optional
- `gender`: String/controlled enum only if operationally required
- `address`: Object, optional
- `emergencyContact`: restricted object, optional
- `createdAt`, `updatedAt`

Treat this as sensitive personal data; collect only what is necessary.

## 3. `doctorProfiles`
- `_id`: ObjectId
- `userId`: ObjectId ref `users`, unique
- `departmentId`: ObjectId ref `departments`
- `specialty`: String
- `qualifications`: [String]
- `experienceYears`: Number
- `bio`: String
- `profileImageUrl`: String
- `publiclyListed`: Boolean
- `createdAt`, `updatedAt`

## 4. `departments`
- `_id`: ObjectId
- `name`: String, required
- `slug`: String, unique
- `description`: String
- `imageUrl`: String
- `isActive`: Boolean
- `createdAt`, `updatedAt`

## 5. `doctorSchedules`
- `_id`: ObjectId
- `doctorId`: ObjectId ref `doctorProfiles`
- `dayOfWeek`: Number (0-6)
- `startTime`: String (`HH:mm`, hospital timezone)
- `endTime`: String (`HH:mm`, hospital timezone)
- `slotDurationMinutes`: Number
- `effectiveFrom`: Date
- `effectiveTo`: Date, optional
- `isActive`: Boolean

Index: doctor/day/effective range.

## 6. `appointments`
- `_id`: ObjectId
- `patientId`: ObjectId ref `patientProfiles`
- `doctorId`: ObjectId ref `doctorProfiles`
- `departmentId`: ObjectId ref `departments`
- `startAt`: Date (UTC)
- `endAt`: Date (UTC)
- `status`: Enum `REQUESTED | CONFIRMED | CHECKED_IN | COMPLETED | CANCELLED | REJECTED`
- `reasonForVisit`: String, optional and length-limited
- `patientNote`: String, optional
- `staffNote`: String, restricted
- `createdBy`: ObjectId ref `users`
- `cancelledAt`: Date, optional
- `createdAt`, `updatedAt`

Indexes: patient/startAt, doctor/startAt, status/startAt. Add a uniqueness/concurrency mechanism for active doctor slot reservations. Avoid indexing free-text medical content.

## 7. `contentPages`
- `_id`: ObjectId
- `slug`: String, unique
- `title`: String
- `body`: String or structured content
- `published`: Boolean
- `updatedBy`: ObjectId ref `users`
- timestamps

## 8. `auditLogs`
- `_id`: ObjectId
- `actorUserId`: ObjectId ref `users`
- `action`: String
- `resourceType`: String
- `resourceId`: ObjectId/String
- `occurredAt`: Date
- `requestId`: String
- `metadata`: allow-listed non-sensitive metadata only

Do not store passwords, tokens, full medical notes, or unnecessary personal information in audit logs.

## 9. Relationships
- `users` 1:1 `patientProfiles` for patient accounts.
- `users` 1:1 `doctorProfiles` for doctor accounts.
- `departments` 1:N `doctorProfiles`.
- `doctorProfiles` 1:N `doctorSchedules`.
- `patientProfiles` 1:N `appointments`.
- `doctorProfiles` 1:N `appointments`.
- `departments` 1:N `appointments`.

## 10. Data governance
Use synthetic records for development. Define consent, retention, correction, export, and deletion policies before processing real patient data. Confirm local legal and regulatory requirements with qualified counsel and the hospital.
