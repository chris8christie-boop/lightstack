# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Tests

* `pnpm test:db` runs the access rule checks (`tests/rls.test.mjs`, 44 checks) and the read function checks (`tests/read.test.mjs`, 31 checks) on an embedded Postgres, after every migration. Nothing needs to be running.
* With `supabase start` running, this runs the access rule checks on the real stack, with Supabase's own auth and storage:

  ```
  DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node supabase/tests/rls.test.mjs
  ```

  CI does this on every push, and "Deploy to staging" does it on staging. Each run is one transaction that is rolled back, so it leaves no data behind (see `tests/db.mjs`).
