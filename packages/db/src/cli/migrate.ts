import { createPool } from '../client';
import { migrate } from '../migrate';

const pool = createPool();
try {
  await migrate(pool);
} finally {
  await pool.end();
}
