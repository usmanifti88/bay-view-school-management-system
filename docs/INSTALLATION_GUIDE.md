# Install and Run on Another Windows Machine

This guide is for a Windows 10/11 computer with a fresh copy of the project. It includes checks so you can skip software that is already installed. Use PowerShell for the commands below.

## What needs to be installed?

- PostgreSQL 18, including its command-line tools (`psql` and `createdb`).
- Node.js 22 LTS (22.12 or newer) or Node.js 20.19 or newer. The Node.js installer also installs npm.
- The project-specific JavaScript packages, installed locally by `npm ci`.

React, Express, Vite, and the other JavaScript libraries do **not** need a separate global installation. They are listed in the project package files and will be installed by npm.

## 1. Copy and extract the project

Copy the project ZIP to the new computer and extract it to a normal folder, for example:

```text
C:\BayView\bay-view-school-management-system
```

Do not run the app from inside the ZIP. Open PowerShell and change to the extracted project folder. Use your actual path if it differs:

```powershell
Set-Location 'C:\BayView\bay-view-school-management-system'
```

## 2. Check for Node.js and npm

```powershell
node --version
npm --version
```

If both commands return versions, check that Node.js is new enough:

- Node.js `v22.12.0` or newer in major version 22; or
- Node.js `v20.19.0` or newer in major version 20.

If either command is missing, or Node.js is too old, install the current Node.js LTS release from [nodejs.org](https://nodejs.org/). Close and reopen PowerShell after installation, then run the checks again.

## 3. Check for PostgreSQL 18

Check whether the PostgreSQL Windows service and command-line client are available:

```powershell
Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue
Get-Command psql -ErrorAction SilentlyContinue
psql --version
```

If PostgreSQL is installed and the service is running, but `psql` is not recognized, check the usual install location:

```powershell
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
Test-Path "$pgBin\psql.exe"
& "$pgBin\psql.exe" --version
```

If that file exists, use this `$pgBin` path in the database commands below. If PostgreSQL is missing, or is not version 18, install PostgreSQL 18 using the [official Windows installer instructions](https://www.postgresql.org/download/windows/). Include the command-line tools during setup, remember the password you set for the `postgres` database administrator, and leave the PostgreSQL service running.

For the remaining steps, choose the executable path that works:

```powershell
# If psql and createdb are on PATH:
$pgBin = ''

# Otherwise, use the PostgreSQL 18 install directory:
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
```

## 4. Create a fresh database and app login

These commands create a **new, empty** database named `bay_view_school`. Use a database administrator account, normally `postgres`, when prompted for its password.

```powershell
if ($pgBin) {
    & "$pgBin\createdb.exe" -U postgres bay_view_school
} else {
    createdb -U postgres bay_view_school
}
```

Create a separate login for the application. This avoids connecting the app as the PostgreSQL administrator. The `\password` command prompts for a password without putting it directly in the command:

```powershell
if ($pgBin) {
    & "$pgBin\psql.exe" -U postgres -d postgres
} else {
    psql -U postgres -d postgres
}
```

At the `psql` prompt, enter:

```sql
CREATE ROLE school_app LOGIN;
\password school_app
\q
```

Choose a strong, local-only password and keep it available for the application configuration. If the role already exists, use `ALTER ROLE school_app LOGIN;` instead of `CREATE ROLE school_app LOGIN;`, then run `\password school_app`.

## 5. Create the schema and fictional sample data

From the project root in PowerShell, run:

```powershell
if ($pgBin) {
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\schema.sql'
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\seed.sql'
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\tests.sql'
} else {
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\schema.sql'
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\seed.sql'
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\tests.sql'
}
```

The schema and seed scripts are intended for a **new, empty database**. Do not rerun them on a database that already contains this application's tables or data.

Grant the app login access to the schema objects:

```powershell
$grantSql = 'GRANT USAGE ON SCHEMA school TO school_app; GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA school TO school_app; GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA school TO school_app; GRANT EXECUTE ON ALL ROUTINES IN SCHEMA school TO school_app;'
if ($pgBin) {
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -c $grantSql
} else {
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -c $grantSql
}
```

If you are upgrading an existing database from an earlier project version, do not rerun the schema or seed scripts. Apply the specific migration instead:

```powershell
if ($pgBin) {
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\migrations\001_reject_future_payment_dates.sql'
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\migrations\002_require_admission_test_before_offer.sql'
    & "$pgBin\psql.exe" -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\migrations\003_select_tuition_rate_by_billing_month.sql'
} else {
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\migrations\001_reject_future_payment_dates.sql'
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\migrations\002_require_admission_test_before_offer.sql'
    psql -U postgres -d bay_view_school -v ON_ERROR_STOP=1 -f '.\database\migrations\003_select_tuition_rate_by_billing_month.sql'
}
```

## 6. Install the project dependencies

In PowerShell at the extracted project root:

```powershell
npm ci --prefix server
npm ci --prefix client
```

`npm ci` uses the included lock files to install the server and client dependencies. You do not need to install React, Express, or Vite separately.

## 7. Configure the API

Create the server's local environment file from the safe example:

```powershell
if (-not (Test-Path '.\server\.env')) {
    Copy-Item '.env.example' '.\server\.env'
}
```

Generate a session secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Open the file for editing:

```powershell
notepad '.\server\.env'
```

Set these values, replacing the database password and session secret with your local values:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://school_app:YOUR_LOCAL_PASSWORD@localhost:5432/bay_view_school
SESSION_SECRET=PASTE_THE_GENERATED_SECRET_HERE
CLIENT_ORIGIN=http://127.0.0.1:5173
```

Use a URL-safe password for the database connection, or percent-encode special characters in the URL. Keep `server/.env` private; it is a local credentials file and should never be placed in a shared ZIP or committed to Git.

## 8. Start the app

Open **two PowerShell windows**. In the first one, start the API:

```powershell
Set-Location 'C:\BayView\bay-view-school-management-system\server'
npm start
```

In the second one, start the frontend:

```powershell
Set-Location 'C:\BayView\bay-view-school-management-system\client'
npm run dev
```

Keep both windows open, then open [http://127.0.0.1:5173](http://127.0.0.1:5173) in a browser.

For local demonstration, the seeded accounts all use the development-only password `BayViewDemo2026!`. For example:

```text
Email: admin@example.test
Password: BayViewDemo2026!
```

These sample accounts are fictional and are not suitable for production use.

To stop the API and frontend, focus each PowerShell window and press `Ctrl+C`. PostgreSQL runs as a Windows service and can remain running.

## Troubleshooting

- **`node`, `npm`, `psql`, or `createdb` is not recognized:** install the missing software, reopen PowerShell, or use the full PostgreSQL executable path shown above.
- **Database connection refused:** check that the PostgreSQL service is running with `Get-Service -Name 'postgresql*'`; check the database name, password, port, and `DATABASE_URL`.
- **`password authentication failed`:** reset the app role password by opening `psql -U postgres -d postgres`, then running `\password school_app`; update `server/.env` to match.
- **Permission denied for schema or relation:** repeat the schema grants from step 5 as the `postgres` database administrator.
- **Port 3000 or 5173 is already in use:** close the other app using that port before starting this one.
- **Login works but requests fail:** make sure both the API and frontend terminals are running and that `CLIENT_ORIGIN` is exactly `http://127.0.0.1:5173`.

## Sharing the project as a ZIP

Yes. A ZIP of the project source is a normal way to transfer or submit it. The recipient still needs to install PostgreSQL and Node.js, create and seed a database, configure their own `server/.env`, and run `npm ci` as described above.

Include the source folders, SQL scripts, README, documentation, `.env.example`, and both `package-lock.json` files. Do **not** include:

- `server/.env`, any other `.env` or credential file, passwords, or real database backups;
- `node_modules`, `dist`, `build`, coverage output, logs, or temporary files;
- the `.git` folder (not needed for a runnable source archive);
- the original PDFs in `docs/reference/` or any interview recording/document unless you have permission to share them.

Keep `.env.example`; it contains placeholders and tells the recipient which configuration values they need. The repository `.gitignore` helps with Git, but a manual ZIP process may still capture ignored files, so explicitly exclude them before sharing.

For course submission, follow the instructor's requirements for archive format and contents. A ZIP does not replace the required source code, SQL scripts, or documentation.
