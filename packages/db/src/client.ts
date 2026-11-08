import pg from 'pg';

/** Anything we can run a query on: a pool or a checked-out client (inside a transaction). */
export type Queryable = Pick<pg.Pool, 'query'>;

// Return bigint counts (e.g. count(*)) as JS numbers. Our counts stay far below 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, (value) => Number.parseInt(value, 10));

export function createPool(connectionString = process.env.DATABASE_URL): pg.Pool {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env (see README).');
  }
  return new pg.Pool({ connectionString, max: 10 });
}
