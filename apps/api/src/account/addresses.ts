import type { Address, AddressInput } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import { ApiError } from '../errors';

export interface AddressRepository {
  list(userId: number): Promise<Address[]>;
  create(userId: number, input: AddressInput, makeDefault: boolean): Promise<Address>;
  remove(userId: number, id: number): Promise<void>;
  setDefault(userId: number, id: number): Promise<void>;
}

interface Row {
  id: number;
  name: string;
  line1: string;
  line2: string | null;
  postal_code: string;
  city: string;
  country: string;
  is_default: boolean;
}

const toAddress = (r: Row): Address => ({
  id: r.id,
  name: r.name,
  line1: r.line1,
  line2: r.line2,
  postalCode: r.postal_code,
  city: r.city,
  country: r.country,
  isDefault: r.is_default,
});

export const MAX_ADDRESSES = 10;

export function createAddressRepository(db: Queryable): AddressRepository {
  return {
    async list(userId) {
      const { rows } = await db.query<Row>(
        'select * from addresses where user_id = $1 order by is_default desc, id',
        [userId],
      );
      return rows.map(toAddress);
    },

    async create(userId, input, makeDefault) {
      const { rows: count } = await db.query<{ n: number }>('select count(*)::int as n from addresses where user_id = $1', [userId]);
      const n = count[0]?.n ?? 0;
      if (n >= MAX_ADDRESSES) throw new ApiError(409, 'too_many_addresses', `You can save up to ${MAX_ADDRESSES} addresses.`);
      const isDefault = makeDefault || n === 0;
      if (isDefault) await db.query('update addresses set is_default = false where user_id = $1', [userId]);
      const { rows } = await db.query<Row>(
        `insert into addresses (user_id, name, line1, line2, postal_code, city, country, is_default)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
        [userId, input.name, input.line1, input.line2 ?? null, input.postalCode, input.city, input.country, isDefault],
      );
      return toAddress(rows[0]!);
    },

    async remove(userId, id) {
      const { rows } = await db.query<{ is_default: boolean }>(
        'delete from addresses where id = $1 and user_id = $2 returning is_default',
        [id, userId],
      );
      if (!rows[0]) throw new ApiError(404, 'not_found', 'This address doesn’t exist.');
      if (rows[0].is_default) {
        // Promote the oldest remaining address
        await db.query(
          `update addresses set is_default = true where id = (select id from addresses where user_id = $1 order by id limit 1)`,
          [userId],
        );
      }
    },

    async setDefault(userId, id) {
      const { rowCount } = await db.query('select 1 from addresses where id = $1 and user_id = $2', [id, userId]);
      if (!rowCount) throw new ApiError(404, 'not_found', 'This address doesn’t exist.');
      await db.query('update addresses set is_default = (id = $2) where user_id = $1', [userId, id]);
    },
  };
}
