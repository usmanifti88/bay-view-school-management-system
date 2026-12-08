# Bay View High School – School Management System

A full-stack School Management System built with React, Node.js, Express, and PostgreSQL for the CS341 Database Systems course project.

## Technology stack

- Frontend: React, Vite, Tailwind CSS, React Router, Axios, Recharts, and Lucide React
- Backend: Node.js, Express, REST APIs, and `pg`
- Database: PostgreSQL

## Development status

The PostgreSQL schema, triggers, stored procedures, views, fictional seed data, and database checks are implemented. The API and frontend are planned next; the complete web application is not runnable yet.

See [Project Progress](PROJECT_PROGRESS.md) for current status and [the implementation plan](docs/IMPLEMENTATION_PLAN.md) for the architecture and requirement checklist.

## Database setup

Use a local PostgreSQL database and run these commands from the repository root:

```powershell
createdb bay_view_school
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/schema.sql
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/seed.sql
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/tests.sql
```

The scripts expect a new, empty database. See [Database Documentation](docs/DATABASE_DOCUMENTATION.md) for schema details and the supported database workflows.

## Development demo accounts

The seed script creates one account for each role. All use the development-only password `BayViewDemo2026!`.

| Role | Email |
| --- | --- |
| Admissions Officer | `admissions@example.test` |
| Administrator | `admin@example.test` |
| Teacher | `teacher@example.test` |
| HR Officer | `hr@example.test` |
| Accounts Officer | `accounts@example.test` |
| Management | `management@example.test` |
| Parent | `parent@example.test` |

These fictional accounts are for local development only and must not be used in production.

## Reference documents

Original course PDFs are kept locally in `docs/reference/` and excluded from Git. Do not copy or publish them without permission.
