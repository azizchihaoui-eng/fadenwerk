import type pg from 'pg';
import type {
  ChatConversation,
  ChatConversationSummary,
  ChatFilter,
  ChatMessage,
  SessionUser,
  StaffChatDetail,
  StartChatInput,
} from '@fadenwerk/shared';
import { hashToken, newToken } from '../auth/sessions';
import { ApiError } from '../errors';

export interface ChatRepository {
  start(input: StartChatInput, user: SessionUser | null): Promise<{ conversation: ChatConversation; token: string }>;
  /** The customer's chat: by its cookie token, or (signed in) their latest open chat. */
  findForCustomer(token: string | undefined, userId: number | undefined): Promise<ChatConversation | null>;
  addCustomerMessage(conversationId: number, body: string): Promise<ChatMessage>;
  markReadByCustomer(conversationId: number): Promise<void>;
  // Staff
  list(filter: ChatFilter, staffId: number): Promise<ChatConversationSummary[]>;
  get(id: number): Promise<StaffChatDetail | null>;
  summary(id: number): Promise<ChatConversationSummary | null>;
  reply(id: number, staff: SessionUser, body: string): Promise<ChatMessage>;
  assign(id: number, staffId: number | null): Promise<void>;
  setStatus(id: number, status: 'open' | 'closed'): Promise<void>;
  markReadByStaff(id: number): Promise<void>;
  unreadCount(): Promise<number>;
}

interface MessageRow {
  id: number;
  sender: ChatMessage['sender'];
  staff_name: string | null;
  body: string;
  created_at: Date;
  read_at: Date | null;
}

const toMessage = (m: MessageRow): ChatMessage => ({
  id: m.id,
  sender: m.sender,
  staffName: m.staff_name,
  body: m.body,
  createdAt: m.created_at.toISOString(),
  readAt: m.read_at?.toISOString() ?? null,
});

const SUMMARY = `
  select c.id, coalesce(u.name, c.guest_name, 'Guest') as customer_name, coalesce(u.email, c.guest_email) as customer_email,
         c.user_id, o.number as order_number, c.status, c.created_at,
         a.id as assignee_id, a.name as assignee_name,
         (select json_build_object('body', m.body, 'sender', m.sender, 'at', m.created_at)
          from chat_messages m where m.conversation_id = c.id order by m.created_at desc, m.id desc limit 1) as last_message,
         (select count(*)::int from chat_messages m where m.conversation_id = c.id and m.sender = 'customer' and m.read_at is null) as unread
  from chat_conversations c
  left join users u on u.id = c.user_id
  left join users a on a.id = c.assigned_to
  left join orders o on o.id = c.order_id`;

interface SummaryRow {
  id: number;
  customer_name: string;
  customer_email: string | null;
  user_id: number | null;
  order_number: string | null;
  status: 'open' | 'closed';
  created_at: Date;
  assignee_id: number | null;
  assignee_name: string | null;
  last_message: { body: string; sender: ChatMessage['sender']; at: string } | null;
  unread: number;
}

const toSummary = (r: SummaryRow): ChatConversationSummary => ({
  id: r.id,
  customerName: r.customer_name,
  customerEmail: r.customer_email,
  userId: r.user_id,
  orderNumber: r.order_number,
  status: r.status,
  assignedTo: r.assignee_id ? { id: r.assignee_id, name: r.assignee_name! } : null,
  lastMessage: r.last_message,
  unread: r.unread,
  createdAt: r.created_at.toISOString(),
});

export function createChatRepository(pool: pg.Pool): ChatRepository {
  const messages = async (id: number) => {
    const { rows } = await pool.query<MessageRow>(
      `select * from (
         select m.id, m.sender, s.name as staff_name, m.body, m.created_at, m.read_at
         from chat_messages m left join users s on s.id = m.staff_id
         where m.conversation_id = $1 order by m.created_at desc, m.id desc limit 200
       ) recent order by created_at, id`,
      [id],
    );
    return rows.map(toMessage);
  };

  const summary = async (id: number) => {
    const { rows } = await pool.query<SummaryRow>(`${SUMMARY} where c.id = $1`, [id]);
    return rows[0] ? toSummary(rows[0]) : null;
  };

  const full = async (id: number): Promise<ChatConversation | null> => {
    const s = await summary(id);
    return s ? { ...s, messages: await messages(id) } : null;
  };

  return {
    summary,

    async start(input, user) {
      const token = newToken();
      const client = await pool.connect();
      try {
        await client.query('begin');
        // Link the order only if it exists (staff see it as context; nothing is shown to the customer)
        const order = input.orderNumber
          ? (await client.query<{ id: number }>('select id from orders where number = $1', [input.orderNumber])).rows[0]
          : undefined;
        const { rows } = await client.query<{ id: number }>(
          `insert into chat_conversations (user_id, guest_name, guest_email, order_id, status, access_token_hash, last_message_at)
           values ($1, $2, $3, $4, 'open', $5, now()) returning id`,
          [user?.id ?? null, user ? null : input.name, user ? null : (input.email ?? null), order?.id ?? null, hashToken(token)],
        );
        const id = rows[0]!.id;
        await client.query(`insert into chat_messages (conversation_id, sender, body) values ($1, 'customer', $2)`, [id, input.message]);
        await client.query('commit');
        return { conversation: (await full(id))!, token };
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },

    async findForCustomer(token, userId) {
      if (token && token.length <= 100) {
        const { rows } = await pool.query<{ id: number }>('select id from chat_conversations where access_token_hash = $1', [hashToken(token)]);
        if (rows[0]) return full(rows[0].id);
      }
      if (userId !== undefined) {
        const { rows } = await pool.query<{ id: number }>(
          `select id from chat_conversations where user_id = $1 and status = 'open' order by last_message_at desc limit 1`,
          [userId],
        );
        if (rows[0]) return full(rows[0].id);
      }
      return null;
    },

    async addCustomerMessage(conversationId, body) {
      const { rows } = await pool.query<MessageRow>(
        `with m as (insert into chat_messages (conversation_id, sender, body) values ($1, 'customer', $2) returning *),
              c as (update chat_conversations set last_message_at = now(), status = 'open' where id = $1)
         select m.id, m.sender, null::text as staff_name, m.body, m.created_at, m.read_at from m`,
        [conversationId, body],
      );
      return toMessage(rows[0]!);
    },

    async markReadByCustomer(conversationId) {
      await pool.query(`update chat_messages set read_at = now() where conversation_id = $1 and sender = 'staff' and read_at is null`, [conversationId]);
    },

    async list(filter, staffId) {
      const where =
        filter === 'closed'
          ? `c.status = 'closed'`
          : filter === 'mine'
            ? `c.status = 'open' and c.assigned_to = $1`
            : filter === 'unassigned'
              ? `c.status = 'open' and c.assigned_to is null`
              : `c.status = 'open'`;
      const { rows } = await pool.query<SummaryRow>(
        `${SUMMARY} where ${where} order by (select max(created_at) from chat_messages m where m.conversation_id = c.id) desc nulls last limit 100`,
        filter === 'mine' ? [staffId] : [],
      );
      return rows.map(toSummary);
    },

    async get(id) {
      const conversation = await full(id);
      if (!conversation) return null;
      const { rows } = await pool.query<{ number: string; placed_at: Date; status: string; total_cents: number }>(
        `select o.number, o.placed_at, o.status, o.total_cents from orders o
         where ($1::int is not null and o.user_id = $1) or ($2::text is not null and lower(o.email) = lower($2))
         order by o.placed_at desc limit 5`,
        [conversation.userId, conversation.customerEmail],
      );
      return {
        ...conversation,
        customer: {
          id: conversation.userId,
          name: conversation.customerName,
          email: conversation.customerEmail,
          orders: rows.map((o) => ({ number: o.number, placedAt: o.placed_at.toISOString(), status: o.status, total: o.total_cents })),
        },
      };
    },

    async reply(id, staff, body) {
      const { rows } = await pool.query<MessageRow>(
        `with conv as (
           update chat_conversations set last_message_at = now(), status = 'open', assigned_to = coalesce(assigned_to, $2)
           where id = $1 returning id
         ),
         m as (insert into chat_messages (conversation_id, sender, staff_id, body) select id, 'staff', $2, $3 from conv returning *)
         select m.id, m.sender, $4::text as staff_name, m.body, m.created_at, m.read_at from m`,
        [id, staff.id, body, staff.name],
      );
      if (!rows[0]) throw new ApiError(404, 'not_found', 'This conversation doesn’t exist.');
      // Replying means the customer's messages have been read
      await pool.query(`update chat_messages set read_at = now() where conversation_id = $1 and sender = 'customer' and read_at is null`, [id]);
      return toMessage(rows[0]);
    },

    async assign(id, staffId) {
      const { rowCount } = await pool.query('update chat_conversations set assigned_to = $2 where id = $1', [id, staffId]);
      if (!rowCount) throw new ApiError(404, 'not_found', 'This conversation doesn’t exist.');
    },

    async setStatus(id, status) {
      const { rowCount } = await pool.query('update chat_conversations set status = $2 where id = $1', [id, status]);
      if (!rowCount) throw new ApiError(404, 'not_found', 'This conversation doesn’t exist.');
    },

    async markReadByStaff(id) {
      await pool.query(`update chat_messages set read_at = now() where conversation_id = $1 and sender = 'customer' and read_at is null`, [id]);
    },

    async unreadCount() {
      const { rows } = await pool.query<{ n: number }>(
        `select count(distinct c.id)::int as n from chat_conversations c join chat_messages m on m.conversation_id = c.id
         where c.status = 'open' and m.sender = 'customer' and m.read_at is null`,
      );
      return rows[0]?.n ?? 0;
    },
  };
}
