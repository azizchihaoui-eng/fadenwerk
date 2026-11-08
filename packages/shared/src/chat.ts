import { z } from 'zod';
import { emailSchema, nameSchema, ORDER_NUMBER } from './account';

export const CHAT_MAX_LENGTH = 2000;

const body = z
  .string({ error: 'Please write a message.' })
  .trim()
  .min(1, { error: 'Please write a message.' })
  .max(CHAT_MAX_LENGTH, { error: `Please keep it under ${CHAT_MAX_LENGTH} characters.` });

export const startChatSchema = z.object({
  name: nameSchema,
  email: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), emailSchema.optional()),
  orderNumber: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim().toUpperCase() || undefined : v),
    z.string().regex(ORDER_NUMBER, { error: 'Order numbers look like FW-10482.' }).optional(),
  ),
  message: body,
});
export type StartChatInput = z.infer<typeof startChatSchema>;

export const chatMessageSchema = z.object({ body });

/** Ready-made answers for staff (type "/" in the composer). {name} is the customer's first name. */
export const CANNED_ANSWERS = [
  { key: 'hello', title: 'Greeting', text: 'Hi {name}, thanks for getting in touch. Let me look into this for you.' },
  { key: 'tracking', title: 'Where is my order', text: 'I’ve checked your order: it’s with the carrier and should arrive within the next two working days. You can follow it on your order page.' },
  { key: 'returns', title: 'How to return', text: 'You can start a return on your order page under “Start a return”: pick the items and a reason, and you’ll get a free return label. You have 30 days from delivery.' },
  { key: 'refund', title: 'Refund timing', text: 'Once your return has arrived and been checked, the refund goes back to your original payment method. It usually shows up within 3–5 working days.' },
  { key: 'sizes', title: 'Size advice', text: 'Our cuts are relaxed: if you’re between two sizes, most people take the smaller one. Each product page has a size guide with exact measurements.' },
  { key: 'bye', title: 'Closing', text: 'Is there anything else I can help with? Have a lovely day!' },
] as const;

export interface ChatMessage {
  id: number;
  sender: 'customer' | 'staff' | 'system';
  staffName: string | null;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface ChatConversationSummary {
  id: number;
  customerName: string;
  customerEmail: string | null;
  userId: number | null;
  orderNumber: string | null;
  status: 'open' | 'closed';
  assignedTo: { id: number; name: string } | null;
  lastMessage: { body: string; sender: ChatMessage['sender']; at: string } | null;
  /** Customer messages staff haven't read yet. */
  unread: number;
  createdAt: string;
}

export interface ChatConversation extends ChatConversationSummary {
  messages: ChatMessage[];
}

export interface StaffChatDetail extends ChatConversation {
  customer: {
    id: number | null;
    name: string;
    email: string | null;
    orders: Array<{ number: string; placedAt: string; status: string; total: number }>;
  };
}

/** Events over the chat WebSocket. Server → client, except "typing", which also goes client → server. */
export type ChatEvent =
  | { type: 'message'; conversationId: number; message: ChatMessage }
  | { type: 'typing'; conversationId: number; from: 'customer' | 'staff'; name?: string }
  | { type: 'conversation'; conversation: ChatConversationSummary }
  | { type: 'read'; conversationId: number; by: 'customer' | 'staff' };
