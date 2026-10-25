# Implementation and verification status

Recorded on 25 October 2026 (Africa/Lagos). This is a local academic demonstration using fictional records. No external production deployment or real institutional data import has occurred.

## Implemented

- Next.js App Router / React / TypeScript / Tailwind application, shadcn-style Button primitive, Lucide icons and Recharts.
- Node.js Route Handlers, PostgreSQL-only persistence, Prisma 7 adapter, schema and two committed SQL migrations.
- Argon2id authentication, opaque database-backed cookie sessions, stored roles, CSRF and Origin checks, expiry, logout, durable account login throttling, deactivation, secure password changes and administrative resets.
- Three protected role dashboards, real database statistics, six administrator summary cards, active academic session, weighted attendance, distribution chart and recent authorized activity.
- Student and lecturer registration/edit/deactivation/reset workflows; course creation/editing; session years and activation; semester-specific lecturer assignments/reassignment; enrollments; configurable minimum and warning margin.
- Assigned-course register creation, existing registers, search, mark-all present, present/absent marking, live counts, drafts, review, atomic finalization, repeated submission handling, cancellation and audited administrator corrections.
- Own-record student dashboard, registered courses, history, progress indicators, low-attendance notices and printing.
- Course/student/low reports, academic session/course/department/level filters, database-derived PDF and XLSX exports, A4 printing including all paginated rows.
- Random local environment initialization, guarded fictional seed, project-local PostgreSQL launcher, clean production administrator bootstrap, Windows README, deployment/backup guide, architecture/API documentation and Chapter Four design mapping.
- Search, directory sorting, report filtering, table pagination, responsive navigation, keyboard controls, dialog focus handling, loading/empty/error/success states and confirmation actions.

## Executed checks

| Check                                                | Actual outcome                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Dependency installation and Prisma client generation | Passed; direct Node tool scripts support the Windows ampersand path                                                 |
| PostgreSQL startup                                   | Passed using project-local PostgreSQL; Docker engine was unavailable                                                |
| `prisma migrate deploy`                              | Passed; both initial and integrity migrations applied                                                               |
| `prisma migrate dev` after deployment                | Passed; already in sync, no pending schema changes                                                                  |
| Guarded demo seed                                    | Passed; 20 students, 3 lecturers, 4 courses, 80 enrollments, 48 finalized classes, 960 marks initially              |
| Prisma schema validation                             | Passed                                                                                                              |
| TypeScript check                                     | Passed                                                                                                              |
| Vitest calculation/validation suite                  | 21 tests passed, including PDF and Excel logo embedding                                                             |
| Real API/database integration suite                  | 37 checks passed                                                                                                    |
| Chromium browser suite                               | 7 workflow tests passed, plus the logo-loading browser check passed                                                 |
| Production build                                     | Passed; optimized Next.js build and TypeScript compilation succeeded                                                |
| Built-server smoke test                              | Passed; login page, admin authentication, secure cookie attributes, protected pages/data, logout                    |
| Clean production bootstrap                           | Passed in an isolated temporary database; forced password change, repeat guard and production seed refusal verified |
| Dependency advisory audit                            | Zero known vulnerabilities reported after patched dependencies were installed                                       |

The integration checks include successful/failed login, stored-role authorization, safe responses, student isolation, registration, profile updates, duplicate matriculation with transactional rollback, course creation, assignments, enrollment duplication, zero-class results, unassigned lecturer rejection, student mutation rejection, drafts, complete registers, concurrent repeat finalization, finalized immutability, cancelled/draft exclusion, calculations, audited corrections, parseable PDF/XLSX data, protected report filtering, threshold changes, database profile-role invariants, rollback after a forced database failure, password change/reset, expired sessions, deactivation, logout, CSRF and rate limits.

The Chromium suite covers administrator login/directory/logout, student isolation, full lecturer create/draft/review/finalize/history workflow, mobile width/navigation, and every supported page for all three roles. Earlier runs identified a non-scrollable short-viewport sidebar, which was fixed. Test locator/navigation timing defects were also corrected; no failing tests were disabled or skipped.

Testing intentionally added `TEST/` students, `T…` courses and browser-verification classes. Current dashboard counts therefore exceed the initial seed counts and remain calculated from the actual database. Test fixture students are deactivated after API checks; their history and audit records remain. The database is not silently reset after verification.

## Deployment work and limits

Local availability repair: a subsequent log showed both PostgreSQL and the web server stopped, causing HTTP connection refusal and failed HMR WebSocket connections. `scripts/start-local.mjs`, `npm run start:local` and `Start-Attendance.cmd` now provide repeatable local startup, check readiness, reuse running services and launch missing services as hidden detached background processes. This local launcher preserves credentials and academic records and is not a production service supervisor.

Local login repair, 25 October 2026: PostgreSQL was stopped, causing a connection-refused login error. The local database was restarted. The edited `SEED_PASSWORD` no longer matched the seeded administrator and was below the minimum password length. Only the seeded local administrator was recovered with a random temporary password stored privately as `ADMIN_RECOVERY_PASSWORD`, existing administrator sessions were revoked, and an audit entry was written. Successful administrator login and verification-session logout both returned HTTP 200. A password change is mandatory after login. TypeScript and all 21 unit tests passed again. Database connectivity errors now return HTTP 503 with an actionable development message. The local database remains running for the user's current session.

Production source and setup instructions are prepared. External hosting, DNS, TLS, production PostgreSQL, real-user onboarding, institutional approval, stress testing and backup-restoration drills remain deployment tasks. This application has not been represented as production-deployed or institutionally accepted.

The current aggregate API loads the authorized department dataset and paginates in the browser. Large institutional deployment needs server pagination/SQL aggregation and load testing. Administrator privileges cover this departmental application rather than isolated tenants. Proxy-level IP throttling and operational retention/cleanup are documented production responsibilities. Password recovery uses administrator resets; email/SMS providers are not configured. Biometrics, RFID and native mobile applications are intentionally outside scope.

Branding update: the user confirmed logo.jpg as the institutional logo. The original JPEG is copied without modification to public/assets/kadpoly-logo.jpg and used on login, sidebar, printable reports and PDF/XLSX exports. The production build and TypeScript check passed after this update; the asset returned HTTP 200 and the Chromium logo check passed.
