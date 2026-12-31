# Technology Stack
## Hospital & Clinic Management Website

## 1. Approved stack
| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React.js | Component-based UI |
| Build tooling | Vite | Development server and production build |
| Routing | React Router | Client-side routing |
| HTTP client | Axios or Fetch | REST API communication |
| Backend runtime | Node.js | JavaScript server runtime |
| Backend framework | Express.js | REST API and middleware |
| Database | MongoDB Atlas | Hosted document database |
| ODM | Mongoose | Schemas, validation, and data access |
| Authentication | JWT | Stateless access authentication |
| Password hashing | Argon2id or bcrypt | Password storage |
| Validation | Zod / express-validator | Request validation |
| Security | Helmet, CORS, rate limiting | API hardening |
| Testing | Vitest, React Testing Library, Jest/Supertest | Unit and API tests |
| API reference | OpenAPI / Swagger | Endpoint documentation |
| Version control | Git and GitHub | Source control |
| Frontend hosting | Vercel or equivalent | React deployment |
| Backend hosting | Render or equivalent | Express deployment |
| Database hosting | MongoDB Atlas | Managed MongoDB |

## 2. Architecture
React SPA → HTTPS REST API → Express middleware/controllers/services → Mongoose → MongoDB Atlas.

## 3. Suggested repository structure
```text
hospital-clinic/
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── layouts/
│       ├── pages/
│       ├── features/
│       ├── routes/
│       ├── services/
│       ├── hooks/
│       ├── utils/
│       └── styles/
├── server/
│   └── src/
│       ├── config/
│       ├── models/
│       ├── controllers/
│       ├── services/
│       ├── routes/
│       ├── middleware/
│       ├── validators/
│       ├── utils/
│       └── app.js
├── docs/
├── .gitignore
└── README.md
```

## 4. Configuration
Use `.env` locally and platform-managed secrets in production. Never commit `.env`.

Required keys are listed in `.env.example`. Use separate development, test, and production databases. Configure MongoDB Atlas network access narrowly and use a least-privilege database user.

## 5. Engineering decisions
- Use Mongoose models with explicit schemas and indexes.
- Keep controllers thin; business rules belong in services.
- Validate and normalize request input at API boundaries.
- Use pagination for directory and appointment list endpoints.
- Store timestamps in UTC; display in the hospital's configured timezone.
- Use a transaction or another safe concurrency strategy for appointment slot reservation where supported by the chosen MongoDB deployment.
- Store uploaded files in object storage or a managed media service; do not rely on ephemeral application disk for production.
- Keep clinical/medical data out of logs and analytics unless explicitly approved and protected.
