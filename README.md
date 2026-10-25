# KADPOLY Attendance Management System

A functional Node.js / Next.js application for the Department of Computer Science, Kaduna Polytechnic. PostgreSQL persists accounts, academic records, class registers, settings, sessions and audit logs. The original academic document is unchanged. See [architecture and API contracts](docs/ARCHITECTURE.md), [Chapter Four mapping](docs/CHAPTER-FOUR-MAPPING.md), [deployment](docs/DEPLOYMENT.md), and [actual verification status](STATUS.md).

## Windows quick start

For this already-initialized workspace, double-click `Start-Attendance.cmd` or run `npm.cmd run start:local`. The launcher checks PostgreSQL and the login page, starts missing local services in hidden background processes, and reuses services that are already running. Open http://localhost:3100/login. Closing the launcher terminal does not stop the services. Logs are saved in ignored `.local/application.log`, `.local/application.error.log`, `.local/postgres.log` and `.local/postgres.error.log`. Run the launcher again after restarting Windows. It does not migrate, reseed, reset passwords or erase data. The two-terminal workflow below remains available for development and initial setup.

Open this folder in VS Code. In PowerShell, use `npm.cmd` when execution policy blocks `npm.ps1`; no policy change is necessary. Project scripts call Node entry points directly to support the ampersand in `C:\Users\Bf&s3\Desktop\ATTENDENCE`.

Node.js 24 LTS is the development baseline. If it is missing:

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
# Open a fresh terminal after installation.
node --version
npm.cmd --version
```

The project is already created in this folder. For a separate checkout, clone your own repository into a new folder, open that folder and run the commands below. Do not scaffold over these files.

```powershell
Set-Location -LiteralPath 'C:\Users\Bf&s3\Desktop\ATTENDENCE'
npm.cmd install
npm.cmd run setup:local
```

`setup:local` creates `.env` only when it does not already exist. It generates random database and demo passwords. Existing configuration is preserved. `.env` and `.local` are ignored by Git. `.env.example` documents the keys.

### Option A: project-local PostgreSQL, no system service

The optional development launcher uses real PostgreSQL binaries, not SQLite or an in-memory substitute. Its persistent cluster lives at `.local/postgres`; it binds to loopback. It is development tooling, not the production database procedure. Keep the database terminal open:

```powershell
npm.cmd run db:local
```

In a second terminal in this folder:

```powershell
npm.cmd run db:migrate
npm.cmd run seed
npm.cmd run dev
```

Open **http://localhost:3100**. Port 3100 avoids another service already occupying port 3000 on this machine. Keep `APP_URL` synchronized with the actual browser origin if you change ports. Stop each process with Ctrl+C; PostgreSQL data survives a normal shutdown.

The requested Prisma workflow is supported through `npm.cmd run db:migrate`, which invokes `prisma migrate dev` directly. In a path without special shell characters, `npx prisma migrate dev` is equivalent. The npm script is more reliable for this Windows username.

### Option B: existing or separately installed PostgreSQL

Install PostgreSQL using the [official Windows installer](https://www.postgresql.org/download/windows/) and retain your private administrator password. Open SQL Shell (`psql`) and connect as the installation administrator. Create a dedicated local login and database:

```sql
CREATE ROLE ams LOGIN CREATEDB;
\password ams
CREATE DATABASE kadpoly OWNER ams;
```

Enter a private password at the prompt. `CREATEDB` allows Prisma’s development shadow database; production roles should not have this permission. Update `.env` with `DATABASE_URL="postgresql://ams:YOUR_URL_ENCODED_PASSWORD@localhost:5432/kadpoly?schema=public"`. URL-encode special password characters. Keep the server running, then run `db:migrate`, `seed`, and `dev` above. Do not run both PostgreSQL options on the same port. No XAMPP, MySQL, PHP or Apache is needed.

## Development login

Local administrator recovery on 25 October 2026: the administrator now uses `ADMIN_RECOVERY_PASSWORD` in the private `.env` and must change it after signing in. Other accounts were not reset. Editing `SEED_PASSWORD` after initialization does not change passwords already stored in PostgreSQL; it is only an input to the initial seed.

Open `.env` in VS Code and read **SEED_PASSWORD** locally. The seed used this private value; there is no fixed published password. Do not share `.env` or add it to source control.

| Role          | Username                              | Password                |
| ------------- | ------------------------------------- | ----------------------- |
| Administrator | `admin`                               | private `SEED_PASSWORD` |
| Lecturers     | `lecturer1`, `lecturer2`, `lecturer3` | private `SEED_PASSWORD` |
| Students      | `student01` through `student20`       | private `SEED_PASSWORD` |

All demo names and matric/staff numbers are visibly fictional. The seed creates 20 students, 3 lecturers, 4 courses, 1 academic session, 80 enrollments, 48 finalized classes and 960 marks. Three students have attendance below the initial 75% minimum. A five-point warning margin makes 75–below 80% Warning. Both values are configurable.

Seeding requires `ALLOW_DEMO_SEED=true`, refuses production, and refuses a non-empty database. Re-running it preserves existing data and returns an error. It does not reset accounts. Integration tests add `TEST/` matric numbers and `T…` courses; those records remain deliberately visible for audit review.

## Demonstration workflow

1. Sign in as admin. Explore dashboard statistics, search/sort/paginate Students, register a student, and review courses, session years and lecturer assignments.
2. Create an offering under Course assignments using the required academic session and semester, then enroll students. New enrollments count classes from their enrollment date onward.
3. Sign in as the assigned lecturer. Open Record attendance, select the offering, create a class with a date/topic/session number, and mark each eligible student. Save a draft, review, then finalize. Use distinct session numbers for two classes on the same day.
4. Sign in as a registered student to see only that student’s summaries, marks and notices. The student can print their record.
5. As admin or lecturer, filter Reports, print, export PDF or export XLSX. Admins can filter low-attendance reports. Account Settings changes passwords. Admins reset student/lecturer passwords from their directories; the next login requires a new password.
6. Finalized corrections are admin-only through Attendance records → View register → Correct mark. A reason is mandatory and becomes part of the audit trail. Deactivate accounts rather than deleting academic history.

## Validation commands

```powershell
npm.cmd run typecheck
npm.cmd test
# With PostgreSQL and the app running, after seeding:
npm.cmd run test:integration
# First browser installation only:
node node_modules/@playwright/test/cli.js install chromium
npm.cmd run test:e2e
# Stop the development server before building.
npm.cmd run build
npm.cmd start
```

Production cookies are Secure. Use HTTPS for deployed authentication; `npm start` on plain local HTTP is useful for a build smoke check, while `npm run dev` is the local interactive demonstration mode. Never weaken production cookies to accommodate a non-HTTPS host.

The integration script mutates the configured database using labelled fictional fixtures. Use a separate seeded test database when evaluating alongside valuable records. It verifies real APIs, transactions and binary exports; unit tests need no database. Browser tests expect demo users with the current `SEED_PASSWORD`.

## Project organization

- `src/app`: App Router pages and Node-runtime API Route Handler.
- `src/components`: shared role workspace, forms, dashboards, register, reports and UI primitives.
- `src/lib`: authentication, validation, calculations, Prisma client and binary exports.
- `src/services`: role-scoped queries and transactional attendance logic.
- `prisma`: schema, committed SQL migrations and guarded demo seed.
- `scripts`: local PostgreSQL launcher, private environment setup, production bootstrap and API integration suite.
- `src/tests`, `e2e`: calculation/validation tests and real browser tests.

The application retains all data locally in PostgreSQL. Browser localStorage is not used. Deployment is prepared but no public host has been provisioned. Review `STATUS.md` for checks actually executed and documented limits.
