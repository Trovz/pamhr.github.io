# PamHR Backend

Node.js and Express with PostgreSQL (including Supabase Postgres) or legacy MySQL support. The server keeps data in the database and checks who is signed in and what they are allowed to do. The React app does not use it yet; it still saves to the browser (see "Not connected yet").

## Run it

```
npm install
npm run db:setup      create the tables and load the sample data (needs the database settings below)
npm run server        start the API on http://localhost:3001
npm run dev           start the website (it forwards /api to the server)
npm test              run all tests
```

`npm run db:reset` deletes everything in the database and loads the sample data again.

Settings can also go in a file named `.env` in the project folder (see `server/env.example`). The file is ignored by git, so passwords never reach GitHub.

Sample accounts (development only): `hr.admin` / `admin123` and `hr.staff` / `staff123`. Passwords are stored as bcrypt hashes, never as plain text.

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `PORT` | 3001 | Port the API listens on |
| `DATABASE_URL` | | PostgreSQL/Supabase URI, for example the URI from Supabase Project Settings > Database. A `mysql://` URL is still supported for existing deployments |
| `DB_SSL` | | `1` to require certificate-verified TLS for PostgreSQL, or TLS for MySQL |
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `3306` | Legacy MySQL connection settings |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `root`, empty, `pamhr` | Legacy MySQL account settings |
| `DB_SOCKET` | | Legacy MySQL Unix socket path |
| `DB_SSL_CA` | | Legacy MySQL CA certificate path |
| `DB_POOL` | 10 | Most connections the server opens at once |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Websites allowed to call the API, comma separated |
| `NODE_ENV` | | `production` turns on secure cookies and requires real passwords at setup |
| `ADMIN_PASSWORD`, `STAFF_PASSWORD` | | Required by `db:setup` in production (at least 8 characters) |
| `CONFIRM_RESET` | | `yes` is required to run `db:reset` in production |
| `BCRYPT_COST` | 12 | Password hashing strength |
| `SECURE_COOKIES` | | `1` to force secure cookies outside production |

## Files

| File | Job |
|---|---|
| `server/schema.postgres.sql` | PostgreSQL tables, keys and rules for Supabase |
| `server/schema.sql` | Legacy MySQL tables, keys and rules |
| `server/tables.js` | Which columns each table accepts, and who may create, change or delete |
| `server/db.js` | Connection pool, settings from the environment, and query helpers |
| `server/env.js` | Loads the `.env` file |
| `server/setup.js` | Creates the tables and loads the sample data from the app's `seed()` |
| `server/auth.js` | Sign-in, sessions, lockout, password hashing |
| `server/app.js` | All routes |
| `server/index.js` | Starts the server |
| `server/server.test.js` | Server integration tests (need a dedicated test database, see below) |
| `src/data/api.js` | Browser client for the API (ready, not used by the screens yet) |

The server reuses `src/domain.js` for the payroll calculation, the CSC late table, the pay periods and working days, so the website and the server cannot disagree.

## Database

Same names as the data the app already uses, so the API returns the same shapes.

```
users ── sessions
departments, types, salaryGrades, schedules, positions, leaveTypes, holidays, allowances, dedTypes   (reference data)
employees ─┬─ docs, education, eligibility, experience, promotions   (201 file)
           ├─ credits ── leaveTypes
           ├─ leaves ── leaveApprovals ── users
           ├─ overtime
           ├─ dtr            one row per employee per pay period: present, absent, lateMin
           ├─ empAllow ── allowances
           ├─ loans
           └─ payroll        one row per employee per pay period, deductions kept in `items`
periodStatus   Processing or Finalized, per pay period
audit          who did what and when
```

Money and day counts are stored as exact decimals (`NUMERIC` in PostgreSQL), dates and times as text like `2026-10-31` and `08:00`, so the API returns the same values the app already uses. Text columns have length limits and the API rejects anything longer.

DTR and payroll stay in step: adding a DTR record creates that employee's Processing payroll record for the period, editing it recalculates the record, and removing it removes the record. Finalized periods are never changed.

Rules in the database itself: one DTR and one payroll record per employee per period, no negative days or amounts, allowed values for status and role, and deleting an employee removes their records.

## Who can do what

| | Administrator | HR Staff |
|---|---|---|
| Read everything except password data | yes | yes |
| Add and edit employees and 201 files | yes | yes |
| Delete employees and 201 file records | yes | no |
| Leave requests and decisions | yes | yes |
| DTR records | add, edit, delete | add, edit, delete |
| Process payroll, add one record | yes | yes |
| Finalize or remove payroll | yes | no |
| Reference data (departments, positions, salary grades, leave types, holidays, allowances, deductions) | add, edit, delete | read only |
| Leave credit setup | yes | no |
| User accounts | create, reset password, delete | no |
| Audit log | read | read |

Every change is checked on the server, not only hidden in the screen.

## Routes

Everything is under `/api`. All routes except `/health` and `/auth/login` need a signed-in session.

- `GET /health`
- `POST /auth/login` `{ username, password }`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/password` `{ current, next }`
- `GET /state` the whole data set in the shape the app uses today
- `GET /:table`, `GET /:table/:id`, `POST /:table`, `PUT /:table/:id`, `DELETE /:table/:id` for the tables in `server/tables.js`. Lists accept filters such as `/dtr?empId=3`
- `POST /payroll` `{ empId, periodId }`, `POST /payroll/process` `{ periodId }`, `POST /payroll/finalize` `{ periodId }`, `DELETE /payroll/:id`
- `POST /leaves/:id/decision` `{ decision, remarks }`
- `GET /users`, `POST /users`, `PUT /users/:id/password`, `DELETE /users/:id` (Administrator)

Errors come back as `{ "error": "message" }` with the right status: 400 bad data, 401 not signed in, 403 not allowed, 404 not found, 409 conflict (duplicate or finalized period), 429 too many sign-in attempts.

## Security

- Passwords: bcrypt hashes, minimum 8 characters, hashes are never sent out.
- Sessions: random token in an `HttpOnly` cookie, only its hash is stored, expires after 8 hours, ends on logout, and all sessions of a user end when the password changes.
- Sign-in: 5 wrong passwords lock the account for 15 minutes. The error message is the same for a wrong password and an unknown user.
- SQL: every query uses parameters, and column names come from a fixed list.
- Input: types, dates, lists of allowed values, and unknown fields are dropped (a client cannot choose its own `id`).
- Browser safety: only the websites in `ALLOWED_ORIGINS` may call the API, other origins are refused for changes, JSON only, security headers from Helmet.
- Audit: every sign-in (also failed or blocked), password change and data change is recorded.

## Supabase Postgres

1. Create a Supabase project and choose a region close to your users. Keep the project database password private.
2. Copy the PostgreSQL connection URI from Project Settings > Database into the server's local `.env` as `DATABASE_URL`. Keep `DB_SSL=1`; use the connection pooler URI if the hosting provider requires pooled connections.
3. Run `npm run db:setup` once to create the tables and sample accounts. For a production deployment, set `NODE_ENV=production`, `ADMIN_PASSWORD` and `STAFF_PASSWORD` before setup; never deploy the sample passwords.
4. Configure the API host's `DATABASE_URL`, `DB_SSL`, `ALLOWED_ORIGINS` and `NODE_ENV` using its private environment-variable settings. Do not put database credentials in frontend variables or source control.

The server-side authentication remains Express-managed; Supabase is only the PostgreSQL database in this migration. The PostgreSQL schema uses quoted camel-case identifiers to preserve the existing API field names. Verify setup and sign-in on a non-production project before importing real employee data.

## Running the tests

The server tests require a dedicated empty MySQL/PostgreSQL test database. They delete everything in it, so its database name must end with `_test` or they refuse to run. Never point them at a production Supabase database.

```
For local PostgreSQL, create `pamhr_test`, then set `TEST_DATABASE_URL` to its PostgreSQL URI. For legacy MySQL, use `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USER`, `TEST_DB_PASSWORD` and `TEST_DB_NAME`.
```

If no test database can be reached, the server tests are skipped with a warning and the domain tests still run.

## Hosting

GitHub Pages can only host the website. The API needs a computer that stays on: a Node host (such as Google Cloud Run, Render or Railway), or a PC at the office, next to the Cloud SQL database. When the website and the API are on different addresses, set `NODE_ENV=production` (secure cookies), put the website address in `ALLOWED_ORIGINS`, serve the API over HTTPS, and set `VITE_API_URL` when building the website.

## Not connected yet

- The screens still read and write the browser's `localStorage`. The live GitHub Pages site keeps working exactly as before.
- Next step: replace the save and load code in `src/App.jsx` with calls to `src/data/api.js`, add a real sign-in call, and load `GET /state` after signing in. This is a separate change and should be tested screen by screen.
- Not built: restoring a backup file, password reset by email, and a limit on requests per minute (only sign-in is limited). Employee fields that exist in the screens but not in `schema.sql` would be dropped, so compare the forms with `tables.js` when connecting.
