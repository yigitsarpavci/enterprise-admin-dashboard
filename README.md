# Enterprise Operations & Knowledge Platform

[![CI](https://github.com/yigitsarpavci/enterprise-admin-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/yigitsarpavci/enterprise-admin-dashboard/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/badge/coverage-97%25%20API%20layer-brightgreen)](#testing)
[![Security: CodeQL](https://img.shields.io/badge/security-CodeQL%20%7C%20Dependabot-success?logo=github)](https://github.com/yigitsarpavci/enterprise-admin-dashboard/security)

An internal operations tool for a small company: admins delegate tasks, employees log their work and daily routine checks, managers compare people and departments over a date range, and everyone shares an SOP / FAQ knowledge base. Next.js 16 and an Express 5 API run in one Node process and share one signed session.

---

## Quick Start

```bash
cp .env.example .env && npm ci
npx prisma db push && npm run seed   # seeds the admin user: sign in as "admin" (password: SEED_ADMIN_PASSWORD, dev default admin12345)
npm run dev                          # http://localhost:3000 (Next.js + Express API)
```

Production: `npm run build && SESSION_SECRET="$(openssl rand -base64 32)" npm start`. The server refuses to sign sessions without `SESSION_SECRET` in production.

---

## Screenshots

Captured from a production build with seeded demo data.

![Tour](docs/screenshots/tour.gif)

| | |
|---|---|
| ![Administrative console: effort, routine discipline, trends](docs/screenshots/admin.jpg) | ![Personnel database](docs/screenshots/employees.jpg) |
| *Administrative console: effort, routine discipline, trends* | *Personnel database* |
| ![Knowledge base and SOP library (Express API, signed-session RBAC)](docs/screenshots/knowledge.jpg) | ![Daily reports and work logs](docs/screenshots/reports.jpg) |
| *Knowledge base and SOP library (Express API, signed-session RBAC)* | *Daily reports and work logs* |

---

## What It Does

- **Tasks.** Admins assign tasks with deadlines; employees move them through TODO, IN_PROGRESS and COMPLETED (or CANCELLED).
- **Daily reports.** Employees log minutes against tasks and tick a configurable routine checklist each day.
- **Comparison.** For a chosen period and department, employees are ranked by logged minutes and routine completion (checked items ÷ (routine items × days with a submitted report)), alongside completed tasks.
- **Knowledge base.** A searchable SOP / FAQ library served by the Express API. Creating or deleting an entry updates the list immediately (SWR optimistic update) and rolls back if the API refuses, e.g. a 403 for a non-admin.
- **Roles.** `ADMIN` gets the management console; `USER` gets a personal dashboard with tasks, logs and the knowledge base.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>(React 19, SWR, Recharts)"] -->|"pages, server actions"| Next
    Browser -->|"/api/knowledge, /api/faq<br/>session cookie"| Express

    subgraph Server["server.ts: one Node process"]
        Express["Express 5 REST API<br/>validate, authenticate, authorize"]
        Next["Next.js 16 App Router<br/>middleware checks the session"]
    end

    Express --> TypeORM["TypeORM<br/>KnowledgeBaseItem"]
    Next --> Prisma["Prisma<br/>users, tasks, work logs, routines"]
    TypeORM --> KDB[("knowledge.db")]
    Prisma --> DB[("dev.db")]
    Session["Signed session JWT<br/>(jose, HTTP-only cookie)"] -.-> Next
    Session -.-> Express
```

One signed, HTTP-only cookie protects both halves: `middleware.ts` gates `/admin` and `/dashboard`, and the Express `authenticate` / `authorize` middleware gates the knowledge-base API (401 without a valid session, 403 for non-admin writes). Request bodies are validated with `express-validator`, and errors go through one error middleware into a `{ success, data | message }` envelope.

---

## Design Decisions & Trade-offs

- **One process, two frameworks.** `server.ts` mounts the Express API next to the Next.js handler, so there is one port, one deploy and one cookie domain. The knowledge base lives behind a conventional REST API (testable with Supertest, reusable by other clients); the workforce screens use server actions, which need no API layer.
- **Two ORMs on purpose.** Prisma (schema-first, generated client) serves the relational workforce domain; TypeORM's DataMapper with decorated entities serves the API. It shows both styles, at the cost of two schemas and two SQLite files to maintain.
- **Stateless signed sessions.** A `jose`-signed JWT in an HTTP-only cookie needs no session store and can be verified by both Next.js middleware and Express. The trade-off is that sessions cannot be revoked before they expire.
- **Optimistic updates where latency is visible.** Knowledge-base writes update the SWR cache first and roll back on error; the rest of the app revalidates after server actions.

## Known Limitations

- **Tests cover the knowledge-base slice only** (API, controller, page, cache hook). The Prisma workforce domain and its server actions have no automated tests yet.
- **Comparison is computed in application code.** The page loads every employee with their reports for the period and aggregates in JavaScript; with many users this should become a SQL `GROUP BY`.
- **Search is client-side** substring matching over the loaded entries, not full-text search.
- **SQLite only.** Fine for a demo or one office; concurrent writers would need PostgreSQL.
- **No session revocation, password reset or rate limiting on login.**

---

## Testing

```bash
npm test               # Jest
npm run test:coverage  # coverage of the Express API layer (src/server), CI fails below 80%
```

23 tests: Supertest integration tests for the knowledge-base API (CRUD, validation errors, 401 without a session, 403 for non-admin writes, persistence), controller unit tests, React Testing Library tests for the page (search, loading and empty states), and tests for the optimistic cache hook (immediate insert, server-copy swap, rollback on a failed create or delete). API-layer statement coverage is 97%.

CI (GitHub Actions) runs ESLint, the tests with the coverage gate, and a production build on pushes to `main` and on pull requests. CodeQL and Dependabot run on the repository.

## Configuration

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | yes | Prisma SQLite URL, e.g. `file:./dev.db` |
| `SESSION_SECRET` | production | Signs session cookies |
| `COOKIE_SECURE` | no | Set to `true` over HTTPS to mark the session cookie `Secure` (default `false`) |
| `SEED_ADMIN_PASSWORD` | no | Password for the seeded admin (dev default `admin12345`) |
| `KNOWLEDGE_DB_PATH` | no | Knowledge-base SQLite file (default `knowledge.db`; tests use memory) |

## Stack

Next.js 16, React 19, Tailwind CSS 4, SWR, Recharts, Framer Motion · Express 5, express-validator, TypeORM, Prisma, SQLite, jose, bcryptjs · Jest, Supertest, React Testing Library.

## License

[MIT](LICENSE) · Yiğit Sarp Avcı · [GitHub](https://github.com/yigitsarpavci) · [LinkedIn](https://www.linkedin.com/in/yigitsarpavci)
