# Database and sender tests

**Database rules:** needs Postgres 16 with a `postgres` superuser. Each test file gets its own throwaway database.

```bash
PGHOST=/tmp PGPORT=5433 bash supabase/tests/run_tests.sh     # 215 PASS, 0 FAIL as of Dec 29, 2026
```

New migration? Add it to `run_tests.sh` and give it a test file.

**Notification sender:** `sender_test.mjs` runs the real `send-push` function and decrypts what it sends to pretend phones. It needs a database called `e2e` on the same Postgres, with `supabase_stub.sql` and every migration loaded, plus `npm install http_ece deno`.
