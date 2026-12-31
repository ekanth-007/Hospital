# Hospital & Clinic

A responsive hospital and clinic application built with React, Vite, Express, Mongoose and MongoDB. The supplied planning documents are in [docs](./docs/INDEX.md).

## Run locally

Use Node.js 22.12 or newer and npm.

```powershell
npm install
npm run dev
```

Open http://127.0.0.1:5173. The API runs at http://127.0.0.1:5000/api/v1. Register a patient account from the booking page.

The application no longer seeds sample records. Configure a MongoDB connection for persistent data. Without a database, development storage is empty and resets on restart. Keep the server and client hospital timezones consistent.

## Publishing hospital information

Use the administration content editor to publish `home`, `about`, and `facilities` pages with the hospital's approved information. For `facilities`, enter one facility per line as `Facility name | Description`. The homepage only displays published facilities. Add actual departments, doctors and schedules through the administration workspace.

## Features

- Public home, about, department and doctor directories and detail pages, contact form and appointment request flow.
- Patient profile, appointment requests, cancellation and rescheduling.
- Doctor assigned appointments and completion, and receptionist patient registration and appointment management.
- Administrator management for departments, doctors, weekly schedules, staff, content and activity history.
- Available slots use the hospital timezone and are saved in UTC. Default hours are weekdays 9 AM–5 PM with 30-minute slots. Concurrent reservations use a unique slot key in MongoDB.

## Appointment payments

Doctors can open **Payments** in their workspace to set a consultation fee and UPI ID. Patients can choose cash or UPI when requesting an appointment. An online booking displays a UPI QR and a link to open a compatible payment app.

The patient can report an online payment. The doctor checks receipt separately and marks it received. Cash can also be marked received by the doctor. These records do not verify a bank transfer automatically. Automatic confirmation requires a payment provider integration and is not enabled.

The fee and UPI destination are saved with the booking so later changes to the doctor's settings do not change an existing payment request.

## Checks and API

```powershell
npm test
npm run lint
npm run build
```

The OpenAPI document is available at http://127.0.0.1:5000/api/v1/openapi.json. API responses use the documented success and error envelopes. The `X-Demo-User` header selects a synthetic workspace.

## Important limitations

This is a local demonstration. Account selection provides no authentication, and registration creates a demo identity without a password. Do not enter real patient information or expose this demo to the public. Production authentication, account recovery, privacy approval and operational review remain outstanding.

The approved template reference and hospital branding were not supplied. The current Harborview branding, illustrations and layout are provisional and need to be replaced or matched once the reference is available.

## Deployment preparation

The client build is generated in `client/dist`. A Vercel project can use `client` as its root, `npm run build` as its build command and `dist` as its output directory. Configure SPA fallback for client routes and route `/api/*` to the backend service.

The server entry point is `server/src/index.js`. A Render service can install from the repository root with `npm ci` and start with `npm run start -w server`. The server recognizes Render's runtime and port. MongoDB Atlas can provide the persistent store through `MONGODB_URI`.

These deployment settings are preparation only. A public deployment requires completion and independent review of the outstanding production requirements. Document backup ownership and restoration procedures with the hospital before processing real data.
## Local MongoDB

With `mongod` installed and on PATH, start the local database in a separate PowerShell window.

```powershell
& .\scripts\start-local-mongo.ps1
```

The database listens on `127.0.0.1:27017` and stores files in `.local/mongodb`. Set `MONGODB_URI` to `mongodb://127.0.0.1:27017/hospital_clinic_dev` in the server's environment to use it. The server also requires its existing application key configuration before it can start in persistent database mode.

For Atlas later, replace the connection URI in the server environment and restart the API.

## Enquiry replies

Open Admin → Enquiries to approve a new enquiry, write an email reply and send it.
The inbox records approval and reply timestamps. Reply text is sent by email and is not retained in the inbox.

For email delivery, set `MAIL_SMTP_URL` and `MAIL_FROM` in the server environment and restart the API.
Use your hospital's approved SMTP provider. Without these settings, sending shows an error and the enquiry remains approved for retry.
