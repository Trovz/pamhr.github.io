# Supabase setup

The PamHR frontend is a Vite/React app. It signs in with Supabase Auth and reads and writes shared data directly through Supabase Postgres, protected by Row Level Security (RLS). There is no Express API server.

## Environment

The ignored project `.env` file contains:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Vite exposes `VITE_*` values to the browser. Only the public publishable/anon key belongs in these variables. Never put a database password or Supabase secret/service-role key in a `VITE_*` variable or commit it.

The local database setup command also needs server-only settings in `.env`:

```env
DATABASE_URL=postgresql://postgres:YOUR_DATABASE_PASSWORD@YOUR_DATABASE_HOST:5432/postgres
DB_SSL=1
```

Percent-encode reserved characters in the database password. Keep this URI server-side and private. `NODE_ENV=production` setup also requires `ADMIN_PASSWORD` and `STAFF_PASSWORD`.

## Initialize a test database

The `server/` directory contains database initialization utilities, not a web server. On a disposable Supabase project, set the database connection variables above and run:

```sh
npm install
npm run db:setup
```

This creates the tables from `server/schema.postgres.sql` and loads development sample data. Do not run it against a database containing real HR data. `npm run db:reset` is destructive and truncates the database.

After the base schema exists, review and apply `supabase/rls.sql` in the Supabase SQL Editor. It creates Supabase Auth profiles, role-based RLS, and the transactional `apply_app_changes` function used by the browser. This script has not been live-tested; validate it on a non-production project before using real employee data.

Invite users from Supabase Dashboard > Authentication > Users. The frontend authenticates with email and password; legacy Express passwords are not used. Configure the Supabase Auth Site URL and redirect allow-list for local development and the deployed website. Disable public sign-ups if only invited staff should access the app.

## Run and deploy

```sh
npm run dev
npm test
npm run build
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the frontend build environment for the deployed site. The app can be hosted on a static host. Do not configure a Supabase secret key in frontend hosting settings.

Existing browser `localStorage` records are not imported automatically. Export and migrate any needed records securely before switching users to the shared Supabase database. The app supports JSON export, but not restoring backups or resetting shared data from sample records.
