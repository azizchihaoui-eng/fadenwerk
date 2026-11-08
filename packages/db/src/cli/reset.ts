import { createPool } from '../client';
import { migrate } from '../migrate';

// Drops every table and type, then runs all migrations again. Local development only.
const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1|db)[:/]/.test(url)) {
  throw new Error('Refusing to reset a database that is not local (DATABASE_URL must point at localhost or the compose "db" service).');
}

const pool = createPool();
try {
  await pool.query('drop schema public cascade; create schema public;');
  console.log('dropped all tables');
  await migrate(pool);
} finally {
  await pool.end();
}
