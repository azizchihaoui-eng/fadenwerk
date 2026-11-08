import type pg from 'pg';
import { TABLE_ORDER, type DemoData } from './generate';

const MAX_PARAMS = 30_000; // Postgres allows 65,535 bind parameters per statement

async function insertRows(client: pg.PoolClient, table: string, rows: ReadonlyArray<Record<string, unknown>>) {
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0]!);
  const batchSize = Math.max(1, Math.floor(MAX_PARAMS / columns.length));
  const columnList = columns.map((c) => `"${c}"`).join(', ');

  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize);
    const params: unknown[] = [];
    const tuples = batch.map((row) => {
      const placeholders = columns.map((column) => {
        params.push(row[column]);
        return `$${params.length}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    await client.query(`insert into ${table} (${columnList}) values ${tuples.join(', ')}`, params);
  }
}

/**
 * Replaces everything in the database with the given demo data, in one transaction.
 * Explicit ids are inserted, then each id sequence is moved past the highest id.
 */
export async function seedDatabase(pool: pg.Pool, data: DemoData, log: (msg: string) => void = console.log): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(`truncate ${[...TABLE_ORDER, 'audit_log', 'cart_items', 'carts', 'sessions', 'wishlist_items', 'contact_messages', 'newsletter_subscribers'].join(', ')} restart identity cascade`);

    for (const table of TABLE_ORDER) {
      await insertRows(client, table, data[table] as ReadonlyArray<Record<string, unknown>>);
      log(`${table.padEnd(22)} ${data[table].length.toLocaleString('en')}`);
    }

    for (const table of TABLE_ORDER) {
      if (table === 'meta' || table === 'product_colours' || table === 'daily_traffic') continue;
      await client.query(
        `select setval(pg_get_serial_sequence($1, 'id'), coalesce((select max(id) from ${table}), 0) + 1, false)`,
        [table],
      );
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
