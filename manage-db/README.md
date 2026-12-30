# The management system

The screens are in `src/manage/` and go online with the website, at `/manage/`. The menu and prices are copied from `src/data/` once, when the restaurant is set up; after that the system keeps its own.

| File | What it is |
| --- | --- |
| `001_service.sql` | The whole database: tables, rules and the ten functions the screens may call. Nothing else can be reached from outside. |
| `002_board.sql` | Added later: order numbers, the New column, drivers, the waiting list, allergens and dish photos. |
| `assistant/index.ts` | The assistant's server, a Supabase Edge Function named `assistant`. It needs the secret `ANTHROPIC_API_KEY`; without it the assistant still understands plain commands. |
| `test/` | Checks that run on a computer with Postgres and no internet. |

## Setting it up

1. Supabase, Authentication, URL Configuration: set the Site URL to the address of `/manage/`, so that emailed links come back to the right place.
2. Open `/manage/`, create the restaurant's account, and enter the setup code. The code works once and is not kept in this repository.
3. Supabase, Edge Functions, Secrets: add `ANTHROPIC_API_KEY`.

## Checks

```sh
export PGURL=postgres://postgres@localhost:5432
node --experimental-default-type=module manage-db/test/parity.test.mjs   # screens and database apply the same rules
node --experimental-default-type=module manage-db/test/serve.mjs         # then, in a second window:
PLAYWRIGHT=playwright CHROME=/usr/bin/google-chrome node manage-db/test/live.mjs
```
