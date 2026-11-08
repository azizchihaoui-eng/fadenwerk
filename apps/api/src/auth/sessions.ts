import { createHash, randomBytes } from 'node:crypto';
import type { SessionUser } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';

export const SESSION_COOKIE = 'fw_session';
export const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 256 random bits, URL-safe. Only its SHA-256 is stored. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface SessionStore {
  create(userId: number, userAgent?: string): Promise<{ token: string; expiresAt: Date }>;
  /** The signed-in user for a token, or null. Extends the session while it's being used. */
  find(token: string | undefined): Promise<SessionUser | null>;
  destroy(token: string | undefined): Promise<void>;
}

export function createSessionStore(db: Queryable): SessionStore {
  return {
    async create(userId, userAgent) {
      const token = newToken();
      const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
      await db.query(
        'insert into sessions (token_hash, user_id, expires_at, user_agent) values ($1, $2, $3, $4)',
        [hashToken(token), userId, expiresAt, userAgent?.slice(0, 300) ?? null],
      );
      return { token, expiresAt };
    },

    async find(token) {
      if (!token || token.length > 100) return null;
      const { rows } = await db.query<SessionUser & { last_seen_at: Date }>(
        `select u.id, u.name, u.email, u.role, s.last_seen_at
         from sessions s join users u on u.id = s.user_id
         where s.token_hash = $1 and s.expires_at > now()`,
        [hashToken(token)],
      );
      const row = rows[0];
      if (!row) return null;
      // Sliding expiry, written at most once an hour to keep reads cheap
      if (Date.now() - row.last_seen_at.getTime() > 60 * 60 * 1000) {
        await db.query(
          `update sessions set last_seen_at = now(), expires_at = now() + interval '${SESSION_DAYS} days' where token_hash = $1`,
          [hashToken(token)],
        );
      }
      return { id: row.id, name: row.name, email: row.email, role: row.role };
    },

    async destroy(token) {
      if (token) await db.query('delete from sessions where token_hash = $1', [hashToken(token)]);
    },
  };
}
