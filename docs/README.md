# Hospital & Clinic Management Website

A responsive hospital website and role-based management portal built with the MERN stack.

## Stack
- React.js (Vite)
- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- JWT authentication

## Project structure
```text
hospital-clinic/
├── client/       # React frontend
├── server/       # Express REST API
└── docs/         # Planning and technical documentation
```

## Prerequisites
- Supported Node.js LTS version
- npm
- MongoDB Atlas project or local MongoDB for development
- Git

## Setup
1. Clone the repository.
2. Install client dependencies inside `client/`.
3. Install server dependencies inside `server/`.
4. Create `server/.env` using `.env.example`.
5. Configure a development MongoDB connection string.
6. Start the API and frontend using their development scripts.

Exact scripts and dependency versions must be added after scaffolding the application; do not assume scripts exist before they are created.

## Environment
See `.env.example`. Never commit real credentials.

## Testing
Add and run unit, component, and API tests as implementation progresses. The release checklist is in `ACCEPTANCE_CRITERIA.md`.

## Security note
Use synthetic data only in development and portfolio demonstrations. Do not upload real patient records or sensitive health information to a demo environment.

## Documentation
See the `docs/` folder for PRD, design, stack, architecture, schema, API, user flows, tasks, and acceptance criteria.
