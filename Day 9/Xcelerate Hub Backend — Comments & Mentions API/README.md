# Xcelerate Hub Backend — Comments & Mentions API

Backend + real database for Xcelerate Hub comments: a post's threaded comments,
per-post mention filtering, a global `@mentions` feed per user, and
author-only comment deletion.

**Stack used:** Node.js (v24) + Express 4, with **SQLite** through Node's
built-in `node:sqlite` driver (`DatabaseSync`). SQLite is a real, on-disk,
transactional database — the file lives at `data/xcelerate.db` — and using the
bundled driver means no native module compilation on any machine.

---

## Running it

```bash
npm install
npm start          # http://127.0.0.1:3000 — API + frontend
```

The frontend is served from the same origin at `/`, so there is no separate dev
server, build step or CORS configuration.

On first start the process creates `data/xcelerate.db`, applies `schema.sql`,
and loads `seed.json` (2 posts, 3 comments, 2 of them with a mention). On later
starts the seed is **skipped** because posts already exist — so data created
through the API survives a restart (the task's persistence requirement).

The shipped database contains exactly the `seed.json` rows — posts 1–2 and
comments 1–3 (mentions `[12]` and `[14]`). Nothing else is inserted: the test
suite removes the one comment it creates, and `npm run seed` re-creates the file
from the seed if you want a pristine copy.

```bash
npm run seed       # optional: delete the DB file so the next start re-seeds
npm run verify     # run tests/run-curl-checks.sh and write curl-commands.txt
```

Environment variables: `PORT` (default `3000`), `DB_PATH` (default
`data/xcelerate.db`).

## Files

| File | Purpose |
| --- | --- |
| `src/index.js` | Entry point: opens the DB, seeds if empty, starts the server. |
| `src/db.js` | Opens SQLite, applies the schema, loads `seed.json` once. |
| `src/app.js` | Express app: JSON API, validation, and static hosting of `public/`. |
| `public/index.html`, `styles.css`, `app.js` | The frontend: post list, comment thread, mention composer, mentions feed. |
| `schema.sql` | The table/index/foreign-key creation statements. |
| `seed.json` | Seed data provided with the task, copied unchanged. |
| `tests/run-curl-checks.sh` | Runs the post list plus all 20 endpoint happy-path/error requests, then deletes the comment it created so the database is left exactly as `seed.json` loaded it. |
| `curl-commands.txt` | The exact curl commands **and the real responses** captured. |
| `persistence-restart.txt` | Evidence that a comment created through the API survived a server restart. |

---

## Schema (judgement calls included)

```sql
posts (
  id          INTEGER PRIMARY KEY,
  text        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
)

comments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id   INTEGER NOT NULL,
  text        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
)

comment_mentions (
  comment_id  INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL,
  PRIMARY KEY (comment_id, user_id)
)

CREATE INDEX idx_comments_post ON comments (post_id, id);
CREATE INDEX idx_mentions_user ON comment_mentions (user_id, comment_id);
```

**Modelling of relationships.** `posts 1—* comments` is a foreign key with
`ON DELETE CASCADE`, so a post's comments and their mention rows can never
outlive the post. `mentions` is a list of userIds in the JSON contract, so it is
normalised into `comment_mentions` rather than stored as a JSON/CSV string:
`"which comments mention user 12?"` becomes an indexed exact-match join instead
of a full scan with fragile substring matching (where user `1` would match
`11`). The composite primary key makes a userId listed twice in one request a
single row, so the API returns `[14]` rather than `[14,14]`.

**API field names stay as specified** (`postId`, `authorId`, `mentions`).
The DB uses snake_case columns and aliases them on read, so the storage layout
and the contract can evolve independently. Timestamps are stored as
`YYYY-MM-DD HH:MM:SS` UTC text, which sorts correctly for "oldest first".

**No `users` table.** `seed.json` supplies no user records, only numeric ids,
so a `users` table would be invented data. Users are therefore opaque positive
integer ids: mentions are not FK-constrained to users, and an unknown user
simply returns an empty feed (`200 []`) instead of a 404 — see *Unclear* below.

---

## Frontend

The API also serves a single-page frontend at **http://127.0.0.1:3000/** (plain
HTML/CSS/JS in `public/`, no build step, same origin as the API, so no CORS
setup). Start the server with `npm start` and open the URL.

What it does:

- **Posts rail** — every post with its live comment count, from `GET /posts`.
- **Thread** — the selected post's comments, oldest first, each with the
author, relative time, `#id`, mention pills, and `@Name` tokens highlighted.
- **"Only comments that mention me"** toggle — switches the thread to
`GET /posts/:id/comments/mentions?userId=…`.
- **Composer** — text plus a mention picker (type a user id and press Enter, or
use the quick-pick chips); sends `POST /posts/:id/comments`. Ctrl+Enter posts.
- **Delete** — appears only on comments authored by the acting user, so it
calls `DELETE /comments/:id`; a 403 from the API surfaces as a red toast.
- **My mentions panel** — `GET /users/:userId/mentions` for the acting user
across all posts; click an item to jump to its post.
- **Acting-as switcher** (top right) — changes `authorId`/`requesterId`, which
is how you can exercise the 403 "not your comment" rule from the UI.

Every API failure is shown with its real status code (`400`, `403`, `404`), so
the UI doubles as a visual check of the contract.

## Endpoints and status codes

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| GET | `/posts` | **200** array with `commentCount` (used by the UI) | — |
| GET | `/posts/:id/comments` | **200** array, oldest first | **404** post missing |
| POST | `/posts/:id/comments` | **201** created comment | **400** bad body, **404** post missing |
| GET | `/posts/:id/comments/mentions?userId=` | **200** array | **400** missing/invalid `userId`, **404** post missing |
| DELETE | `/comments/:id` | **200** `{deleted, comment}` | **400** missing `requesterId`, **403** not the author, **404** comment missing |
| GET | `/users/:userId/mentions` | **200** array across all posts | **400** `userId` not a positive integer |

`GET /posts` is the one endpoint not named in the brief: the frontend needs a
post list to render its rail, and the brief only supplies posts as seed data. It
returns `[{id, text, createdAt, commentCount}]` and leaves the five specified
endpoints and their status codes untouched.

Response shapes mirror `seed.json`:

```json
{ "id": 1, "postId": 1, "authorId": 11, "text": "Nice! @Zoya you should try it too.",
  "mentions": [12], "createdAt": "2026-11-25 05:16:58" }
```

The global feed adds `postText` so the feed is usable without a second call.

**About 409.** The sheet's checklist parenthetically lists `409` among possible
codes, but no endpoint in the spec has a conflict condition, so none is
invented. Deliberately **not** treated as conflicts: posting identical text
twice (legitimate — people repeat themselves), mentioning yourself (allowed),
or mentioning an unknown user id (no user table exists to conflict with). If a
conflict rule is wanted — e.g. "one comment per author per post per minute" —
that would be a 409 on POST and a one-line addition.

**Order of checks** is deliberate: existence first (404), then body validity
(400), then ownership (403). Checking `requesterId` shape before ownership
avoids a 403 that hides a malformed request; checking existence before
validation keeps a missing comment from being reported as a body error.

---

## Edge cases tested (all captured with real responses in `curl-commands.txt`)

| # | Input | Expected | Got |
| --- | --- | --- | --- |
| 1 | `GET /posts/1/comments` | 200, ids 1 then 2 (insertion order) | 200 |
| 2 | `GET /posts/999/comments` | 404 | 404 |
| 3 | `POST /posts/1/comments {"authorId":12,"text":"Welcome @Rahul...","mentions":[14]}` | 201, id 4 | 201 |
| 4 | `POST {"authorId":12}` — no `text` | 400 | 400 |
| 5 | `POST {"authorId":12,"text":"   "}` — whitespace-only text | 400 | 400 |
| 6 | `POST {"text":"No author..."}` — no `authorId` | 400 | 400 |
| 7 | `POST {"mentions":14}` — mentions not an array | 400 | 400 |
| 8 | `POST /posts/999/comments` with valid body | 404 | 404 |
| 9 | Malformed JSON body (`{"authorId":12,"text":`) | 400 | 400 |
| 10 | `GET /posts/1/comments/mentions?userId=12` | 200, only comment 1 | 200 |
| 11 | same path, no `userId` | 400 | 400 |
| 12 | `?userId=abc` | 400 | 400 |
| 13 | `/posts/999/comments/mentions?userId=12` | 404 | 404 |
| 14 | `GET /users/14/mentions` | 200, comments 3 (post 2) and 4 (post 1) | 200 |
| 15 | `GET /users/999/mentions` | 200 `[]` | 200 |
| 16 | `DELETE /comments/2 {"requesterId":11}` (author is 12) | 403 | 403 |
| 17 | `DELETE /comments/999 {"requesterId":12}` | 404 | 404 |
| 18 | `DELETE /comments/2 {}` — no `requesterId` | 400 | 400 |
| 19 | `DELETE /comments/4 {"requesterId":12}` (own comment) | 200 | 200 |
| 20 | `GET /posts/1/comments` after the delete | 200, comment 4 absent | 200 |

Extra observed behaviour: a rejected POST and both failing DELETEs leave the
database unchanged — `GET /posts/1/comments` still returns exactly the
expected comments afterwards (test 20), and the transaction wrapper means a
failure while inserting a comment's mentions never leaves a half-written
comment.

### Persistence proof (`persistence-restart.txt`)

1. `POST /posts/2/comments {"authorId":11,"text":"Persistence probe @Zoya @Rahul","mentions":[12,14]}` returned **201** with `id 5`.
2. The Node process was stopped (`SIGINT`) and started again with `npm start`.
3. The startup log said `Existing data found — seed.json not re-applied
   (data preserved across restarts)` — no re-seed.
4. After the restart, `GET /posts/2/comments` returned comment 5 with
   `"mentions":[12,14]`, and `GET /users/14/mentions` included it too. The
   values came from `data/xcelerate.db` (plus its WAL file), not from
   `seed.json`.
5. The probe comment was then deleted through the API, proving the delete
   path writes to disk as well; the seed comments were untouched throughout.

---

## Anything unclear / assumptions made

1. **DELETE success code** was not specified. Chose **200** with
   `{deleted: true, comment}` so the caller can confirm what was removed
   (204 would have no body).
2. **Unknown user ids.** With no user table, ids cannot be validated. Chose
   "unknown user = empty result" (200 `[]`) for the global feed rather than
   404, because a feed legitimately can be empty and the id is not proof the
   user does not exist.
3. **Whether `mentions` may name the author or users who do not exist.** Seed
   data only supplies ids, so no rule was invented: any positive integer id is
   accepted and deduplicated.
4. **`GET /posts/:id/comments/mentions` on a missing post** — spec only says
   `?userId=` is required. 404-post is checked first so a bad post never
   reports as a bad query parameter; both are covered by tests 11–13.
5. **"Oldest first"** is defined as insertion order, with `created_at` then
   `id` as the tiebreaker. Seed comments share a timestamp, so `id` decides.
6. **Ordering of the global feed** is oldest-first too, across all posts, for
   consistency with the per-post endpoint.
7. **Whether the seed is re-applied on restart.** Rejected: re-seeding would
   wipe API-created data and defeat the persistence requirement, so seeds load
   only into an empty database.
8. **409** is listed in the checklist but unused — see the note above.

---

## Deployed build (public link)

**Live demo:** https://xcelerate-hub-api-yg34ol-preview.freebuff.site

Node with an on-disk SQLite file cannot run on serverless/static hosting, so the
public demo is a port of the same contract to a Cloudflare Worker
(`worker/index.js`) with **D1** (managed SQLite) as the database, deployed
through Freebuff Sites by `deploy.json`. Routes, validation order, response
shapes and status codes are identical to `src/app.js`; the `public/` frontend is
deployed unchanged, so the link serves both the UI (`/`) and the API
(`/posts`, `/posts/1/comments`, …).

The Express + SQLite build in `src/` remains the reference implementation and the
one the curl evidence in `curl-commands.txt` was captured from. Live checks
against the deployed host are in `deployed-checks.txt` (200/201/400/403/404 all
confirmed, including a create → 403 → delete → 404 round-trip).

Files for that build: `worker/index.js` (routes + D1 access) and `deploy.json`
(entry module, `public/` as the asset directory). Redeploy by deploying
`deploy.json` with the site id `3c9e7a52-1b4f-4d8e-8a61-5f2b9c0d7e13` — the
worker, its `DB` binding and the seeded rows survive redeploys.

Note the local Express build and the hosted build each have their own database,
so a comment posted on the live demo never appears in `data/xcelerate.db`.
