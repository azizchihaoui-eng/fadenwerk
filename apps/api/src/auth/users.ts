import type { SessionUser } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';
import { ApiError } from '../errors';

export interface UserRepository {
  findByEmail(email: string): Promise<(SessionUser & { passwordHash: string | null }) | null>;
  create(input: { name: string; email: string; passwordHash: string }): Promise<SessionUser>;
  /** Remembers when someone last signed in (shown to admins on the Team page). */
  recordLogin(userId: number): Promise<void>;
}

export function createUserRepository(db: Queryable): UserRepository {
  return {
    async findByEmail(email) {
      const { rows } = await db.query<SessionUser & { password_hash: string | null }>(
        'select id, name, email, role, password_hash from users where lower(email) = lower($1)',
        [email],
      );
      const row = rows[0];
      return row ? { id: row.id, name: row.name, email: row.email, role: row.role, passwordHash: row.password_hash } : null;
    },

    async recordLogin(userId) {
      await db.query('update users set last_login_at = now() where id = $1', [userId]);
    },

    async create({ name, email, passwordHash }) {
      // No "claiming" of existing rows: without e-mail verification that would let anyone
      // take over an account (and its order history) just by knowing the address.
      const { rows } = await db.query<SessionUser>(
        `insert into users (email, name, password_hash, role) values ($1, $2, $3, 'customer')
         on conflict ((lower(email))) do nothing
         returning id, name, email, role`,
        [email, name, passwordHash],
      );
      if (!rows[0]) {
        throw new ApiError(409, 'email_taken', 'An account with this e-mail already exists. Try signing in instead.', {
          field: 'email',
        });
      }
      return rows[0];
    },
  };
}
