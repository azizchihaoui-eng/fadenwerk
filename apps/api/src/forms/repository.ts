import type { ContactInput, NewsletterInput } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';

export interface FormsRepository {
  saveContact(input: ContactInput, userId: number | null): Promise<{ reference: string }>;
  subscribe(input: NewsletterInput, source: string): Promise<{ status: 'pending' | 'confirmed' | 'unsubscribed' }>;
}

export function createFormsRepository(db: Queryable): FormsRepository {
  return {
    async saveContact(input, userId) {
      const { rows } = await db.query<{ id: number }>(
        `insert into contact_messages (name, email, topic, order_number, message, user_id)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [input.name, input.email, input.topic, input.orderNumber ?? null, input.message, userId],
      );
      return { reference: `MSG-${String(rows[0]!.id).padStart(5, '0')}` };
    },

    async subscribe(input, source) {
      // Signing up again re-activates an unsubscribed address and updates the preference
      const { rows } = await db.query<{ status: 'pending' | 'confirmed' | 'unsubscribed' }>(
        `insert into newsletter_subscribers (email, department, source) values ($1, $2, $3)
         on conflict (email) do update
           set department = coalesce(excluded.department, newsletter_subscribers.department),
               status = case when newsletter_subscribers.status = 'unsubscribed' then 'pending' else newsletter_subscribers.status end
         returning status`,
        [input.email, input.department ?? null, source],
      );
      return { status: rows[0]!.status };
    },
  };
}
