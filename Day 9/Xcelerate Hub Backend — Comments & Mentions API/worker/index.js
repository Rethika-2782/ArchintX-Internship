/**
 * Xcelerate Hub — hosted build of the comments & mentions API.
 *
 * The portfolio-submission deliverable runs on Express + SQLite
 * (src/app.js, src/db.js). This file is the same contract deployed to
 * Cloudflare Workers with D1, because a Node process with an on-disk SQLite
 * file cannot be hosted on a static/serverless platform.
 *
 * Routes, request shapes, validation order and status codes are identical to
 * src/app.js: GET /posts, GET /posts/:id/comments,
 * GET /posts/:id/comments/mentions?userId=, POST /posts/:id/comments,
 * DELETE /comments/:id, GET /users/:userId/mentions.
 * Static frontend (public/) is served from the ASSETS binding.
 */

const SEED = {
  posts: [
    { id: 1, text: 'Finished the React Hooks module today!' },
    { id: 2, text: 'Pandas groupby finally clicked for me.' },
  ],
  comments: [
    { id: 1, postId: 1, authorId: 11, text: 'Nice! @Zoya you should try it too.', mentions: [12] },
    { id: 2, postId: 1, authorId: 12, text: 'Already on it.', mentions: [] },
    { id: 3, postId: 2, authorId: 13, text: '@Rahul check this out.', mentions: [14] },
  ],
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS posts (
     id         INTEGER PRIMARY KEY,
     text       TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS comments (
     id         INTEGER PRIMARY KEY AUTOINCREMENT,
     post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
     author_id  INTEGER NOT NULL,
     text       TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   )`,
  `CREATE TABLE IF NOT EXISTS comment_mentions (
     comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
     user_id    INTEGER NOT NULL,
     PRIMARY KEY (comment_id, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_comments_post ON comments (post_id, id)`,
  `CREATE INDEX IF NOT EXISTS idx_mentions_user ON comment_mentions (user_id, comment_id)`,
];

const COMMENT_COLUMNS = 'id, post_id AS postId, author_id AS authorId, text, created_at AS createdAt';

/** Creates the tables and loads seed.json once, on the first request. */
let ready = null;
function ensureSchema(db) {
  if (!ready) {
    ready = (async () => {
      await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
      const marker = await db.prepare('SELECT COUNT(*) AS count FROM posts').first();
      if (marker && marker.count > 0) return;

      const statements = [];
      for (const post of SEED.posts) {
        statements.push(db.prepare('INSERT INTO posts (id, text) VALUES (?, ?)').bind(post.id, post.text));
      }
      for (const comment of SEED.comments) {
        statements.push(
          db
            .prepare('INSERT INTO comments (id, post_id, author_id, text) VALUES (?, ?, ?, ?)')
            .bind(comment.id, comment.postId, comment.authorId, comment.text)
        );
        for (const userId of comment.mentions) {
          statements.push(
            db
              .prepare('INSERT OR IGNORE INTO comment_mentions (comment_id, user_id) VALUES (?, ?)')
              .bind(comment.id, userId)
          );
        }
      }
      await db.batch(statements);
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

/** Accepts "1", 1, " 7 " — returns a positive integer or null. */
function toId(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const n = Number(value.trim());
    if (Number.isInteger(n) && n > 0) return n;
  }
  return null;
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

async function readJson(request) {
  const raw = await request.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return { __malformed: true };
  }
}

async function postExists(db, postId) {
  return Boolean(await db.prepare('SELECT 1 FROM posts WHERE id = ?').bind(postId).first());
}

async function mentionsFor(db, commentIds) {
  const map = new Map(commentIds.map((id) => [id, []]));
  if (commentIds.length === 0) return map;

  const placeholders = commentIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(
      `SELECT comment_id AS commentId, user_id AS userId
         FROM comment_mentions
        WHERE comment_id IN (${placeholders})
        ORDER BY user_id ASC`
    )
    .bind(...commentIds)
    .all();

  for (const row of results ?? []) map.get(row.commentId)?.push(row.userId);
  return map;
}

async function shapeComments(db, rows) {
  const mentions = await mentionsFor(db, rows.map((r) => r.id));
  return rows.map((row) => ({
    id: row.id,
    postId: row.postId,
    authorId: row.authorId,
    text: row.text,
    mentions: mentions.get(row.id) ?? [],
    createdAt: row.createdAt,
  }));
}

async function handleApi(request, env, url, path) {
  const db = env.DB;
  const method = request.method.toUpperCase();

  // ---------- GET /posts ----------
  if (path === '/posts' && method === 'GET') {
    const { results } = await db
      .prepare(
        `SELECT p.id, p.text, p.created_at AS createdAt,
                (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS commentCount
           FROM posts p
          ORDER BY p.id ASC`
      )
      .all();
    return json(results ?? []);
  }

  // ---------- /posts/:id/comments[/mentions] ----------
  const postMatch = path.match(/^\/posts\/([^/]+)\/comments(?:\/mentions)?$/);
  if (postMatch) {
    const isMentions = path.endsWith('/mentions');
    const postId = toId(postMatch[1]);
    if (postId === null || !(await postExists(db, postId))) {
      return json({ error: 'Post not found' }, 404);
    }

    if (!isMentions && method === 'GET') {
      const { results } = await db
        .prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE post_id = ? ORDER BY created_at ASC, id ASC`)
        .bind(postId)
        .all();
      return json(await shapeComments(db, results ?? []));
    }

    if (isMentions && method === 'GET') {
      const userId = toId(url.searchParams.get('userId'));
      if (userId === null) {
        return json(
          { error: 'Query parameter "userId" is required and must be a positive integer' },
          400
        );
      }
      const { results } = await db
        .prepare(
          `SELECT c.id, c.post_id AS postId, c.author_id AS authorId, c.text, c.created_at AS createdAt
             FROM comments c
             JOIN comment_mentions m ON m.comment_id = c.id
            WHERE c.post_id = ? AND m.user_id = ?
            ORDER BY c.created_at ASC, c.id ASC`
        )
        .bind(postId, userId)
        .all();
      return json(await shapeComments(db, results ?? []));
    }

    if (!isMentions && method === 'POST') {
      const body = await readJson(request);
      if (body.__malformed) return json({ error: 'Request body must be valid JSON' }, 400);

      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) {
        return json({ error: 'Field "text" is required and must be a non-empty string' }, 400);
      }

      const authorId = toId(body.authorId);
      if (authorId === null) {
        return json({ error: 'Field "authorId" is required and must be a positive integer' }, 400);
      }

      const mentions = [];
      if (body.mentions !== undefined && body.mentions !== null) {
        if (!Array.isArray(body.mentions)) {
          return json({ error: 'Field "mentions" must be an array of userIds' }, 400);
        }
        for (const raw of body.mentions) {
          const userId = toId(raw);
          if (userId === null) {
            return json({ error: 'Every entry in "mentions" must be a positive integer userId' }, 400);
          }
          if (!mentions.includes(userId)) mentions.push(userId);
        }
      }

      const inserted = await db
        .prepare('INSERT INTO comments (post_id, author_id, text) VALUES (?, ?, ?)')
        .bind(postId, authorId, text)
        .run();
      const commentId = Number(inserted.meta?.last_row_id);

      if (mentions.length) {
        await db.batch(
          mentions.map((userId) =>
            db
              .prepare('INSERT OR IGNORE INTO comment_mentions (comment_id, user_id) VALUES (?, ?)')
              .bind(commentId, userId)
          )
        );
      }

      const row = await db
        .prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE id = ?`)
        .bind(commentId)
        .first();
      const [shaped] = await shapeComments(db, [row]);
      return json(shaped, 201);
    }

    return json({ error: 'Not found' }, 404);
  }

  // ---------- DELETE /comments/:id ----------
  const commentMatch = path.match(/^\/comments\/([^/]+)$/);
  if (commentMatch && method === 'DELETE') {
    const commentId = toId(commentMatch[1]);
    const comment = commentId === null
      ? null
      : await db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE id = ?`).bind(commentId).first();

    if (!comment) return json({ error: 'Comment not found' }, 404);

    const body = await readJson(request);
    if (body.__malformed) return json({ error: 'Request body must be valid JSON' }, 400);

    const requesterId = toId(body.requesterId);
    if (requesterId === null) {
      return json({ error: 'Field "requesterId" is required and must be a positive integer' }, 400);
    }
    if (requesterId !== comment.authorId) {
      return json({ error: 'Only the comment author may delete this comment' }, 403);
    }

    const [deleted] = await shapeComments(db, [comment]);
    await db.prepare('DELETE FROM comments WHERE id = ?').bind(comment.id).run();
    return json({ deleted: true, comment: deleted });
  }

  // ---------- GET /users/:userId/mentions ----------
  const userMatch = path.match(/^\/users\/([^/]+)\/mentions$/);
  if (userMatch && method === 'GET') {
    const userId = toId(userMatch[1]);
    if (userId === null) return json({ error: 'userId must be a positive integer' }, 400);

    const { results } = await db
      .prepare(
        `SELECT c.id, c.post_id AS postId, p.text AS postText,
                c.author_id AS authorId, c.text, c.created_at AS createdAt
           FROM comments c
           JOIN comment_mentions m ON m.comment_id = c.id
           JOIN posts p ON p.id = c.post_id
          WHERE m.user_id = ?
          ORDER BY c.created_at ASC, c.id ASC`
      )
      .bind(userId)
      .all();

    const rows = results ?? [];
    const mentions = await mentionsFor(db, rows.map((r) => r.id));
    return json(rows.map((row) => ({ ...row, mentions: mentions.get(row.id) ?? [] })));
  }

  if (path === '/posts' || path.startsWith('/posts/') || path.startsWith('/comments') || path.startsWith('/users')) {
    return json({ error: 'Not found' }, 404);
  }

  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : '/';

    const isApi = path === '/posts' || path.startsWith('/posts/') ||
      path.startsWith('/comments') || path.startsWith('/users');

    if (isApi) {
      try {
        await ensureSchema(env.DB);
        const response = await handleApi(request, env, url, path);
        if (response) return response;
      } catch (err) {
        return json({ error: 'Internal server error', detail: String(err && err.message) }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
