# Sakura EDC Backend

NestJS API for Sakura Engineering Document Control. The MVP provides
cookie-based login, administrator-managed accounts, project memberships,
global Project Management integration settings, a database health check, and
access-controlled project selection.

## Requirements

- Node.js 20.19+
- PostgreSQL 16+

## Local setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your local
   PostgreSQL credentials. Do not commit `.env`.
2. Set `BOOTSTRAP_ADMIN_EMAIL` and a unique `BOOTSTRAP_ADMIN_PASSWORD` of at
   least 12 characters and no more than 72 UTF-8 bytes in `.env`. The password
   is only used to create the first administrator and is stored as a bcrypt
   hash.
3. Before saving SSO credentials, set `INTEGRATION_ENCRYPTION_KEY` to a
   randomly generated 32-byte key encoded as 64 hexadecimal characters. For
   example, generate one with
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
   Keep it secret and backed up; losing or changing it prevents decrypting
   stored integration credentials.
4. Create the `sakura_edc` database if it does not exist.
5. Install packages, apply migrations, seed sample projects and the initial
   administrator:

   ```sh
   npm install
   npm run db:migrate
   npm run db:seed
   npm run start:dev
   ```

The API listens on `http://localhost:3000` by default. `db:seed` can be rerun:
sample projects are upserted, and an existing administrator's password is not
overwritten.

## Endpoints

- `GET /api/v1/health` — public database health check.
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`,
  `GET /api/v1/auth/me` — login and session endpoints. The API sets an
  HttpOnly, SameSite=Lax session cookie with an eight-hour expiry.
- `GET /api/v1/projects`, `GET /api/v1/projects/:id` — authenticated project
  access; administrators see all active projects and users see only projects
  assigned to them.
- `GET /api/v1/users`, `POST /api/v1/users`, `PATCH /api/v1/users/:id`,
  `POST /api/v1/users/:id/reset-password` — administrator-only account
  management.
- `GET /api/v1/integrations/login-options` — public list of providers with both
  their connector enabled and SSO configured.
- `GET /api/v1/integrations`, `PATCH /api/v1/integrations/:provider` —
  administrator-only global connector settings.
- `PUT /api/v1/integrations/KANNA/sso-config`,
  `DELETE /api/v1/integrations/KANNA/sso-config` — administrator-only draft
  OAuth2 SSO configuration. The client secret is encrypted at rest and never
  returned by the API.

Project role assignments are stored per project. Password changes and account
deactivation revoke existing sessions. Restrict `FRONTEND_ORIGIN` to trusted
origins and use HTTPS in production; add deployment-level rate limiting before
exposing login publicly.

Project membership roles are Project Manager, Contractor / Vendor, Document
Controller, Engineering Reviewer, and Construction Team. Existing Lead
Reviewer and Approver memberships are migrated to Engineering Reviewer.

The initial integration providers are KANNA, Fieldwire, MANPRO, and Procore.
Enabling a connector stores its status only; it does not establish an API
connection or synchronization. No provider SSO flow is active until its
protocol, credentials, and secure authentication handling are implemented.
The KANNA OAuth2 settings are currently saved as a draft only; login is not
activated because its authorization callback and identity validation flow are
not implemented. Use actual endpoints and claim names from the provider's
documentation, not the UI placeholders. Local Sakura EDC login works
independently of these integrations.
