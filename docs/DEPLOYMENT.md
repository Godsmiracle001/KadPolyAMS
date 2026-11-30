# Node.js and PostgreSQL deployment

## Vercel origin configuration

The committed `vercel.json` runs `npm run db:deploy && npm run build` on Vercel. Connecting Neon and deploying this configuration applies the committed migrations before building. The migration CLI prefers `DIRECT_URL`, `DATABASE_URL_UNPOOLED`, or `POSTGRES_URL_NON_POOLING` when provided, then falls back to `DATABASE_URL`. Application queries continue to use `DATABASE_URL`, which may be pooled. Keep migration credentials private in Vercel environment variables.

Use `APP_URL=https://kad-poly-ams.vercel.app` for the current production site. The Origin check also accepts exact project, deployment and branch domains supplied by Vercel through `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL` and `VERCEL_BRANCH_URL` when `VERCEL=1`. Enable automatic exposure of system environment variables in Vercel if disabled. These system values contain hostnames without an `https://` prefix. Arbitrary Vercel domains and caller-supplied Host/Forwarded headers are never trusted. Stale HTTP/localhost APP_URL values are ignored on Vercel. Session CSRF-token validation remains required for authenticated mutations.

After pushing a change, verify that the Vercel deployment for that commit reaches Ready and serves the production domain. An invalid-login diagnostic should pass origin validation and reach authentication/database validation. A database connection or missing-table error after that requires hosted PostgreSQL configuration and migrations; a 401 means credentials were rejected. Local demonstration credentials are not automatically copied into a hosted database.

Vercel reference: https://vercel.com/docs/environment-variables/system-environment-variables

This application needs a Node.js server and PostgreSQL connection. It is not a static export. The local deliverable does not create an external hosting account, publish a site, configure DNS or upload institutional data.

## Production preparation

1. Provision a Node.js 24-compatible host and a maintained PostgreSQL service. Keep PostgreSQL on a private network or require verified TLS. Limit inbound database access to the app and backup infrastructure.
2. Create a database owner for migrations and a least-privilege application login. The production runtime login needs SELECT/INSERT/UPDATE on application tables, SELECT/INSERT only on AuditLog, and DELETE only on AuthSession and LoginAttempt. Do not grant it deletion of academic history or modification of audit entries. The migration login owns schema DDL. Keep credentials in the host secret store. Use the migration URL only during deployment. Production must not use the optional embedded development launcher.
3. Set `DATABASE_URL`, `APP_URL=https://your-real-domain`, and `NODE_ENV=production`. Set `ALLOW_DEMO_SEED=false`; remove `SEED_PASSWORD`. Never prefix secrets with `NEXT_PUBLIC_`. APP_URL must match the exact public origin for CSRF checks.
4. Install and build from the lockfile, using a build stage with development tooling available:

```powershell
npm.cmd ci
npm.cmd run db:deploy
npm.cmd run build
```

Use `npm` rather than `npm.cmd` on Linux. `migrate deploy` applies the committed SQL migrations and does not create a shadow database. Never run `migrate reset`, `db push --force-reset`, or demo seed against production.

5. For a fresh empty production database, supply private `ADMIN_INITIAL_USERNAME` and `ADMIN_INITIAL_PASSWORD` environment variables, then run:

```powershell
node node_modules/tsx/dist/cli.mjs scripts/bootstrap-admin.ts
```

The bootstrap creates the Computer Science department, an administrator, initial configurable attendance settings, and an audit entry. It refuses a non-empty database. It creates no fictional data. Sign in over HTTPS and change the temporary password. Remove bootstrap environment variables immediately afterward. Additional administrators should be provisioned through a controlled database operation with independently generated Argon2id hashes; a public admin-registration endpoint is intentionally absent.

6. Start the service with `npm start` under a process supervisor/container with automatic restart. The provided script uses port 3100. Front it with an HTTPS reverse proxy such as nginx or your host’s managed TLS endpoint. Do not expose the database or development server publicly. Apply proxy limits for request sizes and IP-based login traffic. Forward the configured public Origin unchanged. Secure session cookies require HTTPS.
7. Verify `/login` returns 200, authenticated role pages work, an unassigned lecturer receives 403, a student cannot retrieve another record, logout revokes its cookie, and report downloads contain expected records. Test with new staging accounts, not the demo seed in production.

## Backup and restore

Use the PostgreSQL tool version appropriate for your server. Supply connection configuration privately through PGHOST, PGPORT, PGUSER, PGDATABASE and PGPASSFILE or an interactive password prompt; avoid placing passwords in shell history. Restrict the backup directory to authorized operators. Backups contain protected academic records.

```powershell
pg_dump -Fc -f kadpoly-backup.dump
# Restore into a NEW empty staging database, not the live database:
pg_restore --no-owner --no-acl --dbname kadpoly_restore_test kadpoly-backup.dump
```

Take scheduled encrypted backups, keep an off-host copy, define retention with the department, and regularly restore into an isolated database to prove recoverability. Back up before migrations. A code rollback does not reverse data migrations; test forward recovery or restore on staging first. Managed PostgreSQL snapshots/PITR may supplement dumps according to the chosen service.

## Operational checklist

- Review all deployment secrets and remove demonstration/bootstrap passwords.
- Use a private production database and HTTPS app origin; verify Secure, HttpOnly and SameSite cookie attributes.
- Apply both initial migrations, including custom CHECK constraints and triggers.
- Initialize real users and academic records; force changes to temporary passwords.
- Test backup restoration and document recovery responsibility.
- Schedule cleanup of expired AuthSession and old LoginAttempt rows. Retain AuditLog according to departmental policy; do not expose audit metadata publicly.
- Monitor application errors, database availability, login failures, export latency and storage growth. Do not log passwords, session cookies or connection strings.
- Review dependency advisories from `npm audit`, lockfile updates and Node/PostgreSQL security releases.
- Obtain departmental acceptance, data-retention decisions, production access review and scale testing before using real student records.

## Known operational limits

One department is seeded and branding is scoped to Computer Science. Role authorization is departmental application-wide for admins; it is not a multi-tenant isolation model. Queries currently load a role-scoped academic dataset to support the demonstration; large institutional deployments need server pagination and SQL aggregation. Authentication uses a database-backed account limiter; perimeter IP throttling belongs at the reverse proxy. No email delivery/password-recovery provider is configured. Administrators set temporary passwords through the protected directory workflow. There is no biometric, RFID, native mobile, offline register synchronization, or external notification service.

Reference: [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting), [Prisma PostgreSQL configuration](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql), [PostgreSQL backup documentation](https://www.postgresql.org/docs/current/backup.html).
