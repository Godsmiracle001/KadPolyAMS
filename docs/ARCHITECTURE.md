# Implementation architecture and contracts

The specification in the pasted request governs the implementation. The supplied Chapters 1–3 document is a functional and visual reference. Its statements about MySQL and XAMPP do not override the explicit PostgreSQL and Node.js requirements.

## Architecture

One Next.js App Router application runs on Node.js 24. React, TypeScript, Tailwind CSS 4, a shadcn-style Radix Slot Button, Lucide icons, and Recharts implement the UI. Node-runtime Route Handlers validate requests with Zod, authorize them against stored account roles and database sessions, and use Prisma 7 with the PostgreSQL driver adapter. PostgreSQL is the only database engine. ExcelJS and pdf-lib generate downloadable files on the server.

```mermaid
flowchart LR
  Browser[React role workspace] --> Routes[Next.js Route Handlers]
  Routes --> Auth[Session and CSRF authorization]
  Auth --> Services[Attendance and data services]
  Services --> Prisma[Prisma PostgreSQL adapter]
  Prisma --> PG[(PostgreSQL)]
  Routes --> Exports[PDF and Excel generation]
```

## Entities

Users have one stored role and optional one-to-one Student or Lecturer profiles. A database constraint trigger prevents profile/role mismatch. Departments own students, lecturers, courses, and threshold settings. AcademicSession stores the session year; Semester is FIRST or SECOND on a course offering. CourseAssignment connects a course, lecturer, academic session, and semester. A unique offering constraint prevents duplicate course/session/semester combinations. Enrollments connect students to offerings. ClassSession separates a held class from individual student marks. Attendance connects an enrolled student to a class exactly once. AuthSession stores a hash of the opaque cookie token, CSRF token, account, and expiry. LoginAttempt stores durable rate limits. AuditLog records actor, action, object, time, and correction reasons.

Foreign keys use restrictive deletion for academic history. Deactivating an account revokes its sessions and preserves its profile and attendance. Academic session activation uses a transaction and a partial unique index. Settings and positive session numbers have database CHECK constraints. Attendance writes also have a database trigger requiring enrollment by the class date.

## Attendance rules

- The unique class identity is offering + date + session number. Multiple classes on a day use distinct positive numbers.
- Only FINALIZED sessions count. DRAFT and CANCELLED sessions never count.
- Eligibility starts on the UTC calendar date of enrollment. Class dates are PostgreSQL DATE values, independent of browser timezone. A student enrolled after an earlier class date has no denominator for that earlier class.
- Deactivated students retain historical enrollment and remain in existing registers; deactivation removes login access, not academic history. There is no destructive unenrollment workflow.
- Finalization requires exactly one present/absent mark for each eligible enrollment. A row lock serializes simultaneous operations on the same class. Marks, class status, and audit entry commit in one transaction.
- Repeating an identical finalized submission returns the existing class. Changing marks requires an admin correction and a reason of at least 10 characters.
- Percentages are rounded to two decimal places for display and threshold classification. Overall attendance uses SUM(attended)/SUM(held), not the mean of course percentages.
- Zero held classes yields null / “Not Available”. Below threshold is less than the configured minimum. Warning is from minimum inclusive to minimum + margin exclusive. Meets Threshold starts at minimum + margin. The sum cannot exceed 100; a zero margin disables Warning.
- Dashboard attendance statistics use the active academic session. The student/lecturer directories and course catalogue contain all retained records; account status is displayed separately.
- Attendance supports academic review and is not an independent examination eligibility decision.

## Authentication

Argon2id hashes passwords. A random 256-bit bearer token is stored only in an HTTP-only, SameSite=Lax cookie; its SHA-256 digest identifies the database session. Sessions expire after eight hours and are checked against current account activity on every request. Production cookies are Secure and require HTTPS. Mutations require an exact configured APP_URL Origin plus the session’s CSRF token. Login also requires the configured Origin. The server ignores user-supplied role selections. Temporary credentials force a password change before any other mutation. Password change/reset revokes existing sessions. Login is limited to ten attempts per normalized username per 15-minute window, persisted across instances. Add reverse-proxy IP throttling for production perimeter protection.

## Routes

`/login`, `/admin/:section`, `/lecturer/:section`, `/student/:section`. Section allowlists and server session checks protect page rendering. API checks independently enforce permissions. The root redirects to the stored role’s dashboard.

## API contracts

JSON success is `{ "data": ... }`; failures are `{ "error": { "message": "..." } }`. Create uses 201, ordinary success 200, validation 400, absent session 401, forbidden 403, missing record 404, duplicate/conflicting finalization 409, rate limit 429, unexpected failure 500. Request payloads are JSON. Mutations except login use `x-csrf-token` obtained from `/api/auth/me` and the same-origin session cookie. Export responses return binary downloads.

| Endpoint                                  | Methods            | Access and payload                                                                                                    |
| ----------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `/api/auth/login`                         | POST               | username, password; establishes cookie                                                                                |
| `/api/auth/me`                            | GET                | current public account and CSRF token                                                                                 |
| `/api/auth/logout`                        | POST               | revoke current session                                                                                                |
| `/api/auth/password`                      | POST               | currentPassword, newPassword; revokes all own sessions                                                                |
| `/api/overview`                           | GET                | role-scoped directories, offerings, history, calculated summaries                                                     |
| `/api/students`                           | GET, POST          | admin; fullName, matricNumber, departmentId, level, username, password                                                |
| `/api/students/:id`                       | GET, PATCH, DELETE | admin; edit name, matric number, department, level, username, active status or deactivate                             |
| `/api/lecturers`                          | GET, POST          | admin; fullName, staffId, departmentId, username, password                                                            |
| `/api/lecturers/:id`                      | GET, PATCH, DELETE | admin; edit name, staff ID, department, username, active status or deactivate                                         |
| `/api/courses`                            | GET, POST          | admin; courseCode, courseTitle, departmentId                                                                          |
| `/api/courses/:id`                        | PATCH              | admin; same course fields                                                                                             |
| `/api/assignments`                        | GET, POST          | scoped read; admin create courseId, lecturerId, academicSessionId, semester                                           |
| `/api/academic-sessions`                  | GET, POST          | admin; sessionName, isActive                                                                                          |
| `/api/academic-sessions/:id`              | PATCH              | admin; isActive                                                                                                       |
| `/api/enrollments`                        | GET, POST          | admin; studentId, courseAssignmentId                                                                                  |
| `/api/settings`                           | GET, PUT           | admin; departmentId, minimumPercentage, warningMargin                                                                 |
| `/api/class-sessions`                     | GET, POST          | scoped read; staff create courseAssignmentId, classDate YYYY-MM-DD, sessionNumber, topic                              |
| `/api/class-sessions/:id`                 | GET                | authorized staff register detail                                                                                      |
| `/api/class-sessions/:id/draft`           | PUT                | authorized staff; marks: [{studentId,status}]                                                                         |
| `/api/class-sessions/:id/finalize`        | PUT                | authorized staff; complete marks array                                                                                |
| `/api/class-sessions/:id/cancel`          | POST               | authorized staff; draft only                                                                                          |
| `/api/class-sessions/:id/correction`      | POST               | admin; studentId, status, reason                                                                                      |
| `/api/users/:userId/reset-password`       | POST               | admin; password; temporary credential                                                                                 |
| `/api/reports/course`, `/student`, `/low` | GET                | role-scoped report rows; optional assignmentId, studentId, academicSessionId, departmentId, level, format=pdf or xlsx |

The current UI loads the role’s department data in one aggregate request and paginates tables in the browser. This is appropriate for the academic demonstration. A large multi-department deployment should move directory pagination and aggregate reporting into dedicated SQL queries and paginated APIs. This is a documented scaling limit, not a claim of production load-test coverage.

Audited offering reassignment: PATCH /api/assignments/:id accepts lecturerId from an administrator and preserves offering/session identity.
