import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(ROOT, 'data', 'xcelerate.db');

/**
 * Opens (creating it if needed) the on-disk SQLite database and applies
 * schema.sql. Safe to call on every process start: every statement is
 * IF NOT EXISTS.
 */
export function openDatabase(dbPath = DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(fs.readFileSync(path.join(ROOT, 'schema.sql'), 'utf8'));
  return db;
}

/**
 * Loads seed.json once, on startup, only when the database has no posts yet.
 * Deliberately not "delete and re-insert": a restart must not wipe data the
 * API has since created — that is the persistence proof the task asks for.
 */
export function seedIfEmpty(db, seedPath = path.join(ROOT, 'seed.json')) {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM posts').get();
  if (count > 0) return { seeded: false };

  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

  const insertPost = db.prepare('INSERT INTO posts (id, text) VALUES (?, ?)');
  const insertComment = db.prepare(
    'INSERT INTO comments (id, post_id, author_id, text) VALUES (?, ?, ?, ?)'
  );
  const insertMention = db.prepare(
    'INSERT OR IGNORE INTO comment_mentions (comment_id, user_id) VALUES (?, ?)'
  );

  db.exec('BEGIN');
  try {
    for (const post of seed.posts) insertPost.run(post.id, post.text);
    for (const comment of seed.comments) {
      insertComment.run(comment.id, comment.postId, comment.authorId, comment.text);
      for (const userId of comment.mentions ?? []) insertMention.run(comment.id, userId);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { seeded: true, posts: seed.posts.length, comments: seed.comments.length };
}
