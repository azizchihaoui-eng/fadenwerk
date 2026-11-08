import type { AuditEntry, Paged } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';

/** Every staff change writes one of these (CLAUDE.md §4). Pass the transaction's client to keep them atomic. */
export async function writeAudit(
  db: Queryable,
  entry: { actorId: number | null; action: string; entityType: 'order' | 'variant' | 'staff' | 'return' | 'shipment' | 'chat'; entityId: string; data?: Record<string, unknown> },
) {
  await db.query(
    'insert into audit_log (actor_id, action, entity_type, entity_id, data) values ($1, $2, $3, $4, $5)',
    [entry.actorId, entry.action, entry.entityType, entry.entityId, JSON.stringify(entry.data ?? {})],
  );
}

interface Row {
  id: number;
  created_at: Date;
  actor: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  data: Record<string, unknown>;
  total?: number;
}

const toEntry = (r: Row): AuditEntry => ({
  id: r.id,
  at: r.created_at.toISOString(),
  actor: r.actor,
  action: r.action,
  entityType: r.entity_type,
  entityId: r.entity_id,
  data: r.data,
});

export interface AuditRepository {
  list(query: { entity?: string; page: number }): Promise<Paged<AuditEntry>>;
  forEntity(entityType: string, entityId: string): Promise<AuditEntry[]>;
}

export function createAuditRepository(db: Queryable): AuditRepository {
  const PAGE = 50;
  return {
    async list({ entity, page }) {
      const { rows } = await db.query<Row>(
        `select a.id, a.created_at, u.name as actor, a.action, a.entity_type, a.entity_id, a.data, count(*) over ()::int as total
         from audit_log a left join users u on u.id = a.actor_id
         where ($1::text is null or a.entity_type = $1)
         order by a.created_at desc, a.id desc
         limit ${PAGE} offset $2`,
        [entity ?? null, (page - 1) * PAGE],
      );
      const total = rows[0]?.total ?? 0;
      return { items: rows.map(toEntry), total, page, pageSize: PAGE, pageCount: Math.max(1, Math.ceil(total / PAGE)) };
    },
    async forEntity(entityType, entityId) {
      const { rows } = await db.query<Row>(
        `select a.id, a.created_at, u.name as actor, a.action, a.entity_type, a.entity_id, a.data
         from audit_log a left join users u on u.id = a.actor_id
         where a.entity_type = $1 and a.entity_id = $2
         order by a.created_at desc limit 50`,
        [entityType, entityId],
      );
      return rows.map(toEntry);
    },
  };
}
