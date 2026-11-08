import type { HealthResponse } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';

export type HealthCheck = () => Promise<HealthResponse>;

export function createHealthCheck(db: Queryable): HealthCheck {
  return async () => {
    const time = new Date().toISOString();
    try {
      const { rows } = await db.query<{ value: { generated?: boolean } }>(`select value from meta where key = 'demo_data'`);
      return { status: 'ok', database: 'ok', demoData: rows[0]?.value.generated === true, time };
    } catch {
      return { status: 'degraded', database: 'down', demoData: false, time };
    }
  };
}
