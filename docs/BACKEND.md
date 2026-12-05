# PamHR Backend

Node.js, Express and MySQL. The server keeps the data in a MySQL database (Google Cloud SQL for MySQL when hosted) and checks who is signed in and what they are allowed to do. The React app does not use it yet; it still saves to the browser (see "Not connected yet").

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
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `3306` | Where MySQL runs |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `root`, empty, `pamhr` | Account and database. Use a dedicated account, not `root`, when hosted |
| `DATABASE_URL` | | Alternative to the five settings above: `mysql://user:password@host:3306/pamhr` (the separate settings win if both are given) |
| `DB_SOCKET` | | Unix socket path, used on Google Cloud Run: `/cloudsql/PROJECT:REGION:INSTANCE` |
| `DB_SSL` | | `1` to require an encrypted connection |
| `DB_SSL_CA` | | Path to the instance's `server-ca.pem` when connecting to its public IP directly |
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
| `server/schema.sql` | All tables, keys and rules |
| `server/tables.js` | Which columns each table accepts, and who may create, change or delete |
| `server/db.js` | Connection pool, settings from the environment, and query helpers |
| `server/env.js` | Loads the `.env` file |
| `server/setup.js` | Creates the tables and loads the sample data from the app's `seed()` |
| `server/auth.js` | Sign-in, sessions, lockout, password hashing |
| `server/app.js` | All routes |
| `server/index.js` | Starts the server |
| `server/server.test.js` | 28 server tests (need a MySQL test database, see below) |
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

Money and day counts are stored as exact decimals (`DECIMAL`), dates and times as text like `2026-10-31` and `08:00`, so the API returns the same values the app already uses. Text columns have length limits and the API rejects anything longer.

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

## Google Cloud SQL (MySQL)

1. In the Google Cloud console open SQL, create an instance, choose MySQL 8.0, and pick a region close to the Philippines (for example `asia-southeast1`, Singapore). Cloud SQL is a paid service, so check the current price and choose the smallest size for a demo.
2. Create a database named `pamhr` (character set `utf8mb4`) and a user named `pamhr` with its own password. Do not use the `root` account for the app.
3. Connect the server in one of three ways:
   - **Your own computer (development):** run the Cloud SQL Auth Proxy (`cloud-sql-proxy PROJECT:REGION:INSTANCE`). It listens on `127.0.0.1:3306`, so the default `DB_HOST` works and the connection is encrypted for you.
   - **Google Cloud Run:** add the instance to the service's Cloud SQL connections and set `DB_SOCKET=/cloudsql/PROJECT:REGION:INSTANCE`.
   - **Public IP:** add the server's address to the instance's authorized networks, download its `server-ca.pem`, and set `DB_HOST` to the instance's IP and `DB_SSL_CA` to that file. The Auth Proxy or Cloud Run socket is simpler and safer.
4. Set `DB_USER`, `DB_PASSWORD` and `DB_NAME`, then run `npm run db:setup` once. In production also set `NODE_ENV=production`, `ADMIN_PASSWORD` and `STAFF_PASSWORD`.

The server was tested here against MariaDB 10.11, which speaks the same protocol and SQL as MySQL, and the schema uses only features present in MySQL 8.0. It has not been run against a live Cloud SQL instance yet, so do the first `db:setup` and sign-in on a test instance.

## Running the tests

The 28 server tests need a MySQL or MariaDB server with an empty database for tests. They delete everything in it, so the name must end with `_test` or they refuse to run.

```
CREATE DATABASE pamhr_test CHARACTER SET utf8mb4;
CREATE USER 'pamhr'@'%' IDENTIFIED BY 'pamhr-local';
GRANT ALL ON pamhr_test.* TO 'pamhr'@'%';
```

The tests use `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USER`, `TEST_DB_PASSWORD` and `TEST_DB_NAME` (defaults: `127.0.0.1`, `3306`, `pamhr`, `pamhr-local`, `pamhr_test`). If no test database can be reached, the server tests are skipped with a warning and the 53 calculation tests still run.

## Hosting

GitHub Pages can only host the website. The API needs a computer that stays on: a Node host (such as Google Cloud Run, Render or Railway), or a PC at the office, next to the Cloud SQL database. When the website and the API are on different addresses, set `NODE_ENV=production` (secure cookies), put the website address in `ALLOWED_ORIGINS`, serve the API over HTTPS, and set `VITE_API_URL` when building the website.

## Not connected yet

- The screens still read and write the browser's `localStorage`. The live GitHub Pages site keeps working exactly as before.
- Next step: replace the save and load code in `src/App.jsx` with calls to `src/data/api.js`, add a real sign-in call, and load `GET /state` after signing in. This is a separate change and should be tested screen by screen.
- Not built: restoring a backup file, password reset by email, and a limit on requests per minute (only sign-in is limited). Employee fields that exist in the screens but not in `schema.sql` would be dropped, so compare the forms with `tables.js` when connecting.
