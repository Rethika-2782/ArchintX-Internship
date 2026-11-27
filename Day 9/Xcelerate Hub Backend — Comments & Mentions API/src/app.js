import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

/**
 * Builds the Express app around an already-open SQLite database.
 * Kept separate from index.js so the API can be mounted in tests too.
 */
export function createApp(db) {
  const app = express();
  app.use(express.json());
  // The frontend in /public is a plain static SPA served by the same origin.
  app.use(express.static(PUBLIC_DIR));

  // ---------- helpers ----------

  /** Accepts "1", 1, " 7 " — returns a positive integer or null. */
  function toId(value) {
    if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
      const n = Number(value.trim());
      if (Number.isInteger(n) && n > 0) return n;
    }
    return null;
  }

  function postExists(postId) {
    return Boolean(db.prepare('SELECT 1 FROM posts WHERE id = ?').get(postId));
  }

  function mentionsFor(commentIds) {
    const map = new Map(commentIds.map((id) => [id, []]));
    if (commentIds.length === 0) return map;

    const placeholders = commentIds.map(() => '?').join(',');
    const rows = db
      .prepare(
        `SELECT comment_id AS commentId, user_id AS userId
           FROM comment_mentions
          WHERE comment_id IN (${placeholders})
          ORDER BY user_id ASC`
      )
      .all(...commentIds);

    for (const row of rows) map.get(row.commentId)?.push(row.userId);
    return map;
  }

  function shapeComments(rows) {
    const mentions = mentionsFor(rows.map((r) => r.id));
    return rows.map((row) => ({
      id: row.id,
      postId: row.postId,
      authorId: row.authorId,
      text: row.text,
      mentions: mentions.get(row.id) ?? [],
      createdAt: row.createdAt,
    }));
  }

  const COMMENT_COLUMNS = `id, post_id AS postId, author_id AS authorId, text, created_at AS createdAt`;

  // ---------- GET /posts ----------
  // Added for the frontend: lists posts with their comment counts.
  app.get('/posts', (req, res) => {
    const rows = db
      .prepare(
        `SELECT p.id, p.text, p.created_at AS createdAt,
                (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS commentCount
           FROM posts p
          ORDER BY p.id ASC`
      )
      .all();

    res.json(rows);
  });

  // ---------- GET /posts/:id/comments ----------
  // A post's comments, oldest first. 404 when the post does not exist.
  app.get('/posts/:id/comments', (req, res) => {
    const postId = toId(req.params.id);
    if (postId === null || !postExists(postId)) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const rows = db
      .prepare(
        `SELECT ${COMMENT_COLUMNS}
           FROM comments
          WHERE post_id = ?
          ORDER BY created_at ASC, id ASC`
      )
      .all(postId);

    res.json(shapeComments(rows));
  });

  // ---------- GET /posts/:id/comments/mentions ----------
  // Comments on one post that mention ?userId=. 400 without userId, 404 when
  // the post does not exist. Registered before the /:id/comments handler is
  // not required (different path segment count) but kept next to it.
  app.get('/posts/:id/comments/mentions', (req, res) => {
    const postId = toId(req.params.id);
    if (postId === null || !postExists(postId)) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const userId = toId(req.query.userId);
    if (userId === null) {
      return res.status(400).json({ error: 'Query parameter "userId" is required and must be a positive integer' });
    }

    const rows = db
      .prepare(
        `SELECT ${COMMENT_COLUMNS.split(', ').map((c) => `c.${c}`).join(', ')}
           FROM comments c
           JOIN comment_mentions m ON m.comment_id = c.id
          WHERE c.post_id = ? AND m.user_id = ?
          ORDER BY c.created_at ASC, c.id ASC`
      )
      .all(postId, userId);

    res.json(shapeComments(rows));
  });

  // ---------- POST /posts/:id/comments ----------
  // 201 on success, 400 on a bad body, 404 when the post does not exist.
  app.post('/posts/:id/comments', (req, res) => {
    const postId = toId(req.params.id);
    if (postId === null || !postExists(postId)) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const body = req.body ?? {};
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      return res.status(400).json({ error: 'Field "text" is required and must be a non-empty string' });
    }

    const authorId = toId(body.authorId);
    if (authorId === null) {
      return res.status(400).json({ error: 'Field "authorId" is required and must be a positive integer' });
    }

    let mentions = [];
    if (body.mentions !== undefined && body.mentions !== null) {
      if (!Array.isArray(body.mentions)) {
        return res.status(400).json({ error: 'Field "mentions" must be an array of userIds' });
      }
      for (const raw of body.mentions) {
        const userId = toId(raw);
        if (userId === null) {
          return res.status(400).json({ error: 'Every entry in "mentions" must be a positive integer userId' });
        }
        if (!mentions.includes(userId)) mentions.push(userId);
      }
    }

    const insert = db.prepare(
      'INSERT INTO comments (post_id, author_id, text) VALUES (?, ?, ?)'
    );
    const insertMention = db.prepare(
      'INSERT OR IGNORE INTO comment_mentions (comment_id, user_id) VALUES (?, ?)'
    );

    db.exec('BEGIN');
    let commentId;
    try {
      const result = insert.run(postId, authorId, text);
      commentId = Number(result.lastInsertRowid);
      for (const userId of mentions) insertMention.run(commentId, userId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const row = db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE id = ?`).get(commentId);
    res.status(201).json(shapeComments([row])[0]);
  });

  // ---------- DELETE /comments/:id ----------
  // 404 if missing, 403 if requesterId is not the author, 400 if requesterId
  // is absent, 200 with the deleted comment otherwise.
  app.delete('/comments/:id', (req, res) => {
    const commentId = toId(req.params.id);
    const comment = commentId === null
      ? undefined
      : db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE id = ?`).get(commentId);

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const requesterId = toId((req.body ?? {}).requesterId);
    if (requesterId === null) {
      return res.status(400).json({ error: 'Field "requesterId" is required and must be a positive integer' });
    }

    if (requesterId !== comment.authorId) {
      return res.status(403).json({ error: 'Only the comment author may delete this comment' });
    }

    // Shape the comment (with its mentions) before deleting, because the
    // ON DELETE CASCADE would otherwise leave the response with no mentions.
    const deleted = shapeComments([comment])[0];

    db.prepare('DELETE FROM comments WHERE id = ?').run(comment.id);

    res.json({ deleted: true, comment: deleted });
  });

  // ---------- GET /users/:userId/mentions ----------
  // Global feed: every comment on any post that mentions this user.
  app.get('/users/:userId/mentions', (req, res) => {
    const userId = toId(req.params.userId);
    if (userId === null) {
      return res.status(400).json({ error: 'userId must be a positive integer' });
    }

    const rows = db
      .prepare(
        `SELECT c.id           AS id,
                c.post_id      AS postId,
                p.text         AS postText,
                c.author_id    AS authorId,
                c.text         AS text,
                c.created_at   AS createdAt
           FROM comments c
           JOIN comment_mentions m ON m.comment_id = c.id
           JOIN posts p ON p.id = c.post_id
          WHERE m.user_id = ?
          ORDER BY c.created_at ASC, c.id ASC`
      )
      .all(userId);

    const mentions = mentionsFor(rows.map((r) => r.id));
    res.json(
      rows.map((row) => ({
        ...row,
        mentions: mentions.get(row.id) ?? [],
      }))
    );
  });

  // Unknown API paths answer with JSON rather than the SPA's index.html, so the
  // frontend's fetches always get a parseable error.
  app.use('/posts', (req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/users', (req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/comments', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Malformed JSON body -> 400 JSON instead of Express' HTML error page.
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
