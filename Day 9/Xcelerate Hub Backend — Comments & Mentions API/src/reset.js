// Optional convenience: wipes the dev database so the next `npm start`
// re-loads seed.json from scratch. Not used by the running server.
import fs from 'node:fs';
import { DB_PATH } from './db.js';

for (const suffix of ['', '-wal', '-shm']) {
  const file = `${DB_PATH}${suffix}`;
  if (fs.existsSync(file)) fs.rmSync(file);
}
console.log(`Removed ${DB_PATH} (and WAL files). Run "npm start" to re-seed.`);
