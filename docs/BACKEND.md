# Supabase setup

The PamHR frontend is a Vite/React app. It signs in with Supabase Auth and reads and writes shared data directly through Supabase Postgres, protected by Row Level Security (RLS). There is no Express API server.

## Environment

Create an ignored project-root `.env` file manually; no tracked environment example file is required. Add the frontend settings:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Vite exposes `VITE_*` values to the browser. Only the public publishable/anon key belongs in these variables. Never put a database password or Supabase secret/service-role key in a `VITE_*` variable or commit it.

The local database setup command also reads these server-only settings from the same `.env` file:

```env
DATABASE_URL=postgresql://postgres:YOUR_DATABASE_PASSWORD@YOUR_DATABASE_HOST:5432/postgres
DB_SSL=1
DB_POOL=10
NODE_ENV=development
```

Percent-encode reserved characters in the database password. Keep this URI server-side and private. `NODE_ENV=production` setup also requires `ADMIN_PASSWORD` and `STAFF_PASSWORD`.

## Initialize a test database

Use a disposable Supabase project first. In the Supabase Dashboard, open **SQL Editor** and run the complete contents of `backend/schema.postgres.sql` as a query. This creates the base tables without loading sample HR records. Then run the complete contents of `backend/supabase/rls.sql` as a separate query. The second script creates the Auth profile table, role-based RLS, and the transactional `apply_app_changes` function used by the browser. It also creates profiles for existing Auth users that do not already have one.

Review the scripts and confirm they complete without SQL errors before testing the app. `backend/supabase/rls.sql` has not been live-tested; do not use it with real employee data until it has been validated on a non-production project.

Alternatively, the `backend/` directory contains a local database setup utility. `npm run db:setup` creates the base tables and loads development sample data. It requires a working server-side `DATABASE_URL`; if the direct database host cannot be resolved from your network, copy the **Session pooler** connection URI from the Supabase Dashboard's **Connect** panel into `DATABASE_URL`. Do not run the setup utility against a database containing real HR data. `npm run db:reset` is destructive and truncates the database.

If the REST API reports `PGRST205` for `app_user_profiles`, the profile table is missing from the exposed `public` schema; make sure both SQL scripts completed in order.

Invite users from Supabase Dashboard > Authentication > Users. The frontend authenticates with email and password; legacy Express passwords are not used. For this repository's GitHub Pages deployment, set the Supabase Auth Site URL to `https://trovz.github.io/pamhr.github.io/` and add `https://trovz.github.io/pamhr.github.io/**` and `http://localhost:5173/**` to the redirect allow-list. Disable public sign-ups if only invited staff should access the app.

After the initial RLS setup, run `backend/supabase/role-management.sql` in the Supabase SQL Editor. Administrators can then change roles from **Account > User accounts**. The server verifies the acting Administrator, prevents demoting the last Administrator, and records the actor and old/new roles in the Audit Log. Use this in-app control for attributable role changes; SQL Editor updates do not identify a PamHR user as the actor. Do not rerun the initial `rls.sql` bootstrap just to install this update, because it also syncs existing profiles from the legacy `users` table.

## Run and deploy

```sh
npm run dev
npm test
npm run build
```

For local development, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. For GitHub Pages, add those same names as repository Actions variables under **Settings > Secrets and variables > Actions > Variables**; the deploy workflow passes them to Vite at build time. The app can be hosted on a static host. Do not configure a Supabase secret key in frontend variables.

Existing browser `localStorage` records are not imported automatically. Export and migrate any needed records securely before switching users to the shared Supabase database. The app supports JSON export, but not restoring backups or resetting shared data from sample records.
