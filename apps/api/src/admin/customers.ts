import type { CustomerDetail, CustomerRow, CustomersQuery, Paged } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import type { AddressRepository } from '../account/addresses';
import type { OrderRepository } from '../account/orders';

export interface CustomerRepository {
  list(query: CustomersQuery): Promise<Paged<CustomerRow>>;
  get(id: number): Promise<CustomerDetail | null>;
}

const SORTS: Record<CustomersQuery['sort'], string> = {
  recent: 'last_order_at desc nulls last, u.id desc',
  spent: 'spent desc, u.id',
  orders: 'orders desc, u.id',
  name: 'u.name, u.id',
};

interface Row {
  id: number;
  name: string;
  email: string;
  orders: number;
  spent: number;
  last_order_at: Date | null;
  created_at: Date;
  total?: number;
}

const toRow = (r: Row): CustomerRow => ({
  id: r.id,
  name: r.name,
  email: r.email,
  orders: r.orders,
  spent: r.spent,
  lastOrderAt: r.last_order_at?.toISOString() ?? null,
  createdAt: r.created_at.toISOString(),
});

const SELECT = `
  select u.id, u.name, u.email, u.created_at,
         count(o.id)::int as orders,
         coalesce(sum(o.total_cents) filter (where o.status not in ('cancelled', 'refunded')), 0)::int as spent,
         max(o.placed_at) as last_order_at`;

export function createCustomerRepository(db: Queryable, orders: OrderRepository, addresses: AddressRepository): CustomerRepository {
  return {
    async list(q) {
      const like = q.q ? `%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
      const { rows } = await db.query<Row>(
        `${SELECT}, count(*) over ()::int as total
         from users u left join orders o on o.user_id = u.id
         where u.role = 'customer' and ($1::text is null or u.name ilike $1 or u.email ilike $1)
         group by u.id
         order by ${SORTS[q.sort]}
         limit $2 offset $3`,
        [like, q.pageSize, (q.page - 1) * q.pageSize],
      );
      const total = rows[0]?.total ?? 0;
      return { items: rows.map(toRow), total, page: q.page, pageSize: q.pageSize, pageCount: Math.max(1, Math.ceil(total / q.pageSize)) };
    },

    async get(id) {
      const { rows } = await db.query<Row>(
        `${SELECT} from users u left join orders o on o.user_id = u.id where u.id = $1 and u.role = 'customer' group by u.id`,
        [id],
      );
      if (!rows[0]) return null;
      const [list, saved] = await Promise.all([orders.listForUser(id), addresses.list(id)]);
      return { ...toRow(rows[0]), addresses: saved, recentOrders: list.slice(0, 20) };
    },
  };
}
