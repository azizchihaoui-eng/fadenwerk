import { hash } from '@node-rs/argon2';
import { createPool } from '../client';
import { migrate } from '../migrate';
import { DEMO_CUSTOMER, generateDemoData } from '../seed/generate';
import { seedDatabase } from '../seed/insert';

// SEED_NOW lets you pin the reference date, e.g. for screenshots: SEED_NOW=2026-11-08T12:00:00Z
const now = process.env.SEED_NOW ? new Date(process.env.SEED_NOW) : new Date();
if (Number.isNaN(now.getTime())) throw new Error(`SEED_NOW is not a valid date: ${process.env.SEED_NOW}`);

/** Publicly documented demo password (README). It only unlocks invented demo data. */
export const DEMO_PASSWORD = 'fadenwerk-demo';

const pool = createPool();
try {
  await migrate(pool);
  const started = performance.now();
  const data = generateDemoData({ now });
  console.log(`generated demo data in ${Math.round(performance.now() - started)} ms, inserting…`);
  await seedDatabase(pool, data);
  await pool.query('update users set password_hash = $1 where email = $2', [await hash(DEMO_PASSWORD), DEMO_CUSTOMER.email]);
  console.log(`demo customer: ${DEMO_CUSTOMER.email} / ${DEMO_PASSWORD}`);
  console.log('done. All data is invented demo data.');
} finally {
  await pool.end();
}
