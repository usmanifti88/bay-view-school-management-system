# Bay View High School – School Management System

A full-stack School Management System built with React, Node.js, Express, and PostgreSQL for the CS341 Database Systems course project.

## Technology stack

- Frontend: React, Vite, Tailwind CSS, React Router, Axios, Recharts, and Lucide React
- Backend: Node.js, Express, REST APIs, and `pg`
- Database: PostgreSQL 18

## Development status

The PostgreSQL schema, API, role-based React application, fictional seed data, and database/API tests are implemented. The app runs locally with PostgreSQL and the demo accounts below.

See [Project Progress](PROJECT_PROGRESS.md), the [implementation plan](docs/IMPLEMENTATION_PLAN.md), [screen functionality](docs/SCREEN_FUNCTIONALITY.md), [application flows](docs/APPLICATION_FLOW.md), and [UI design](docs/UI_DESIGN.md).

For a step-by-step Windows setup on a new computer, including prerequisite checks and ZIP sharing guidance, see the [Installation Guide](docs/INSTALLATION_GUIDE.md). Use the [Manual Test Plan](docs/TEST_PLAN.md) for role-by-role acceptance checks.

## Database setup

Use PostgreSQL 18 and create an empty local database. From the repository root, initialize the schema and fictional seed data:

```powershell
createdb bay_view_school
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/schema.sql
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/seed.sql
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/tests.sql
```

For local development, create the application login and grant it access to the schema objects (replace the sample password with a local-only value):

```powershell
psql -d postgres -c "CREATE ROLE school_app LOGIN PASSWORD 'replace-with-a-local-password';"
psql -d bay_view_school -c "GRANT USAGE ON SCHEMA school TO school_app; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA school TO school_app; GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA school TO school_app; GRANT EXECUTE ON ALL ROUTINES IN SCHEMA school TO school_app;"
```

See [Database Documentation](docs/DATABASE_DOCUMENTATION.md) for the schema, constraints, procedures, and views.

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm. From PowerShell at the repository root:

```powershell
npm ci --prefix server
npm ci --prefix client
Copy-Item .env.example server/.env
```

Edit `server/.env` and set `DATABASE_URL` to the local `school_app` credentials. Replace `SESSION_SECRET` with a random value of at least 32 characters. For example, generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Start the API and frontend in separate terminals:

```powershell
Set-Location server
npm start
```

```powershell
Set-Location client
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` requests to the local API at `http://localhost:3000`.

To run API integration tests, point `TEST_DATABASE_URL` at a test database initialized with the same schema and seed data:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://school_app:replace-with-a-local-password@localhost:5432/bay_view_school'
npm test --prefix server
```

Build the client with `npm run build --prefix client`.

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

The interview recording is not part of this repository and must not be published with the application.
