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
/** Same idea for the back office: all four demo staff accounts. */
export const STAFF_PASSWORD = 'fadenwerk-staff';

const pool = createPool();
try {
  await migrate(pool);
  const started = performance.now();
  const data = generateDemoData({ now });
  console.log(`generated demo data in ${Math.round(performance.now() - started)} ms, inserting…`);
  await seedDatabase(pool, data);
  // Locally everyone uses the public demo passwords. A public deployment sets its own (secret) ones:
  // SEED_CUSTOMER_PASSWORD, SEED_STAFF_PASSWORD (demo team), SEED_OWNER_PASSWORD (aziz@), SEED_REVIEWER_PASSWORD (reviewer@)
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || DEMO_PASSWORD;
  const staffPassword = process.env.SEED_STAFF_PASSWORD || STAFF_PASSWORD;
  await pool.query('update users set password_hash = $1 where email = $2', [await hash(customerPassword), DEMO_CUSTOMER.email]);
  await pool.query("update users set password_hash = $1 where role in ('admin', 'support', 'warehouse', 'viewer')", [await hash(staffPassword)]);
  if (process.env.SEED_OWNER_PASSWORD) {
    await pool.query('update users set password_hash = $1 where email = $2', [await hash(process.env.SEED_OWNER_PASSWORD), 'aziz@fadenwerk.example']);
  }
  if (process.env.SEED_REVIEWER_PASSWORD) {
    await pool.query('update users set password_hash = $1 where email = $2', [await hash(process.env.SEED_REVIEWER_PASSWORD), 'reviewer@fadenwerk.example']);
  }
  const shown = (custom: string | undefined, fallback: string) => (custom ? '(from environment)' : fallback);
  console.log(`demo customer: ${DEMO_CUSTOMER.email} / ${shown(process.env.SEED_CUSTOMER_PASSWORD, DEMO_PASSWORD)}`);
  console.log(`staff: mara@ / aziz@ (admin), tobias@ / ayla@ (support), jan@ (warehouse), reviewer@ (read-only) …@fadenwerk.example / ${shown(process.env.SEED_STAFF_PASSWORD, STAFF_PASSWORD)}`);
  console.log('done. All data is invented demo data.');
} finally {
  await pool.end();
}
