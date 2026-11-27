import { openDatabase, seedIfEmpty, DB_PATH } from './db.js';
import { createApp } from './app.js';

const requestedPort = Number(process.env.PORT);
const PORT = Number.isInteger(requestedPort) && requestedPort > 0 ? requestedPort : 3000;

const db = openDatabase();
const seedResult = seedIfEmpty(db);

const app = createApp(db);
const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`Xcelerate Hub comments API listening on http://127.0.0.1:${PORT}`);
  console.log(`SQLite database: ${DB_PATH}`);
  console.log(
    seedResult.seeded
      ? `Seeded ${seedResult.posts} posts and ${seedResult.comments} comments from seed.json`
      : 'Existing data found — seed.json not re-applied (data preserved across restarts)'
  );
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
