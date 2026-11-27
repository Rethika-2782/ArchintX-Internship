-- Xcelerate Hub — comments & mentions schema
-- SQLite. Field names kept in camelCase where the API exposes them; the DB
-- columns use snake_case and are aliased back on read.
--
-- Design note (judgement call): `mentions` is an array of userIds in the JSON
-- contract. SQLite has no array column, and storing a JSON/CSV blob would make
-- "which comments mention user X?" a full table scan with string matching
-- (and would break on ids like 1 vs 11). So mentions are normalised into a
-- join table, which gives an indexed, exact-match lookup for the per-post
-- mentions endpoint and the global feed.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS posts (
  id          INTEGER PRIMARY KEY,
  text        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS comments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id   INTEGER NOT NULL,
  text        TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- One row per mention. The composite primary key makes a userId mentioned
-- twice in the same comment a single, non-duplicated row.
CREATE TABLE IF NOT EXISTS comment_mentions (
  comment_id  INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL,
  PRIMARY KEY (comment_id, user_id)
);

-- Ordering a post's comments oldest-first, and the global feed per user.
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id, id);
CREATE INDEX IF NOT EXISTS idx_mentions_user ON comment_mentions (user_id, comment_id);
