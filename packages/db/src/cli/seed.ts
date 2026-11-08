import { createPool } from '../client';
import { migrate } from '../migrate';
import { generateDemoData } from '../seed/generate';
import { seedDatabase } from '../seed/insert';

// SEED_NOW lets you pin the reference date, e.g. for screenshots: SEED_NOW=2026-11-08T12:00:00Z
const now = process.env.SEED_NOW ? new Date(process.env.SEED_NOW) : new Date();
if (Number.isNaN(now.getTime())) throw new Error(`SEED_NOW is not a valid date: ${process.env.SEED_NOW}`);

const pool = createPool();
try {
  await migrate(pool);
  const started = performance.now();
  const data = generateDemoData({ now });
  console.log(`generated demo data in ${Math.round(performance.now() - started)} ms, inserting…`);
  await seedDatabase(pool, data);
  console.log('done. All data is invented demo data.');
} finally {
  await pool.end();
}
