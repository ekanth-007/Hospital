# API Documentation
## Hospital & Clinic Management Website

**Base URL:** `/api/v1`  
**Format:** JSON  
**Authentication:** `Authorization: Bearer <access-token>` for protected routes.

## 1. Standard response
Success:
```json
{
  "success": true,
  "data": {},
  "message": "Operation completed"
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted fields",
    "fields": {}
  }
}
```

## 2. Authentication
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Patient registration |
| POST | `/auth/login` | Public | Login |
| POST | `/auth/logout` | Authenticated | Logout/token handling |
| POST | `/auth/forgot-password` | Public | Start password reset |
| POST | `/auth/reset-password` | Public, valid reset token | Set new password |
| GET | `/auth/me` | Authenticated | Current user profile |

## 3. Public catalogue
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/departments` | Public | List active departments |
| GET | `/departments/:slug` | Public | Department details |
| GET | `/doctors` | Public | Search/list public doctors |
| GET | `/doctors/:id` | Public | Public doctor profile |

Support pagination and validated query filters.

## 4. Appointments
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/appointments` | Patient or approved guest flow | Request appointment |
| GET | `/appointments/mine` | Patient | Own appointments |
| GET | `/appointments` | Receptionist/Admin; doctor scoped | Operational list |
| GET | `/appointments/:id` | Owner or permitted staff | Appointment detail |
| PATCH | `/appointments/:id/status` | Receptionist/Admin; limited doctor transitions | Update status |
| PATCH | `/appointments/:id/reschedule` | Patient request or authorized staff | Reschedule |

Appointment creation must revalidate availability on the server. Return `409 SLOT_UNAVAILABLE` if another booking takes the slot.

## 5. Admin and staff
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/admin/doctors` | Admin | Create doctor |
| PATCH | `/admin/doctors/:id` | Admin | Update doctor |
| DELETE | `/admin/doctors/:id` | Admin | Deactivate doctor (prefer soft deactivation) |
| POST | `/admin/departments` | Admin | Create department |
| PATCH | `/admin/departments/:id` | Admin | Update department |
| GET | `/admin/users` | Admin | List users |
| PATCH | `/admin/users/:id/status` | Admin | Activate/disable user |
| PUT | `/admin/doctors/:id/schedule` | Admin | Manage schedule |

## 6. Contact
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/contact` | Public, rate-limited | Submit enquiry |

## 7. Validation and status codes
- `200`: successful read/update.
- `201`: resource created.
- `400`: malformed or invalid request.
- `401`: missing/invalid authentication.
- `403`: authenticated but not authorized.
- `404`: resource not found or not visible to caller.
- `409`: booking conflict or duplicate resource.
- `422`: semantically invalid input if adopted consistently.
- `429`: rate limit exceeded.
- `500`: unexpected server error.

## 8. API rules
- Validate ObjectIds and all query parameters.
- Use allow-lists for writable fields; never mass-assign request bodies.
- Paginate list endpoints.
- Enforce resource ownership and role checks server-side.
- Avoid returning password hashes, reset tokens, private staff notes, or restricted medical information.
- Add OpenAPI schemas and example payloads during implementation.
