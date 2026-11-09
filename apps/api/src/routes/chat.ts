import { randomBytes } from 'node:crypto';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { can, chatListQuerySchema, chatMessageSchema, startChatSchema, type ChatEvent } from '@fadenwerk/shared';
import { requireStaff } from '../admin/staff';
import { writeAudit } from '../admin/audit';
import type { ChatHub } from '../chat/hub';
import type { ChatRepository } from '../chat/repository';
import { ApiError } from '../errors';
import type { Queryable } from '@fadenwerk/db';

export const CHAT_COOKIE = 'fw_chat';

interface Options {
  chats: ChatRepository;
  hub: ChatHub;
  db: Queryable;
  corsOrigins: string[];
  secureCookies: boolean;
}

const idParams = z.object({ id: z.coerce.number().int().positive() });

/** Live chat: REST for writing (works without a socket), WebSockets for pushing updates. */
export const chatRoutes: FastifyPluginAsync<Options> = async (app, { chats, hub, db, corsOrigins, secureCookies }) => {
  app.addHook('onSend', async (request, reply) => {
    if (!request.url.endsWith('/ws')) reply.header('cache-control', 'no-store');
  });

  const originAllowed = (request: FastifyRequest) => {
    const origin = request.headers.origin;
    return !origin || corsOrigins.includes(origin);
  };

  const customerConversation = async (request: FastifyRequest) =>
    chats.findForCustomer(request.cookies[CHAT_COOKIE], request.user?.id);

  const remember = (reply: FastifyReply, token: string) =>
    reply.setCookie(CHAT_COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure: secureCookies, maxAge: 60 * 60 * 24 * 30 });

  const publishSummary = async (id: number) => {
    const conversation = await chats.summary(id);
    if (conversation) hub.toStaff({ type: 'conversation', conversation });
  };

  // ---------- Customer ----------
  app.get('/chat/conversation', async (request) => (await customerConversation(request)) ?? null);

  app.post('/chat/conversations', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (request, reply) => {
    const input = startChatSchema.parse(request.body ?? {});
    const { conversation, token } = await chats.start(input, request.user);
    remember(reply, token);
    hub.toStaff({ type: 'conversation', conversation });
    return reply.status(201).send(conversation);
  });

  app.post('/chat/messages', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { body } = chatMessageSchema.parse(request.body ?? {});
    const conversation = await customerConversation(request);
    if (!conversation) throw new ApiError(404, 'no_conversation', 'Start a chat first.');
    const message = await chats.addCustomerMessage(conversation.id, body);
    const event: ChatEvent = { type: 'message', conversationId: conversation.id, message };
    hub.toConversation(conversation.id, event);
    hub.toStaff(event);
    await publishSummary(conversation.id);
    return reply.status(201).send(message);
  });

  app.post('/chat/read', async (request, reply) => {
    const conversation = await customerConversation(request);
    if (conversation) {
      await chats.markReadByCustomer(conversation.id);
      hub.toStaff({ type: 'read', conversationId: conversation.id, by: 'customer' });
    }
    return reply.status(204).send();
  });

  // The shop and the API can live on different hosts (e.g. two run.app addresses), and browsers don't send
  // the shop's cookies to another host. So the shop first asks for a ticket through its same-origin /api proxy
  // (where the cookies do arrive), then opens the socket with ?ticket=. Tickets work once, for 60 seconds.
  const tickets = new Map<string, { conversationId: number; expires: number }>();
  app.get('/chat/ws-ticket', async (request) => {
    const conversation = await customerConversation(request);
    if (!conversation) throw new ApiError(404, 'no_conversation', 'Start a chat first.');
    const now = Date.now();
    for (const [key, t] of tickets) if (t.expires < now) tickets.delete(key);
    const ticket = randomBytes(24).toString('base64url');
    tickets.set(ticket, { conversationId: conversation.id, expires: now + 60_000 });
    return { ticket };
  });

  app.get('/chat/ws', { websocket: true }, async (socket, request) => {
    if (!originAllowed(request)) return socket.close(4403, 'origin');
    const ticketId = (request.query as { ticket?: string }).ticket;
    const ticket = ticketId ? tickets.get(ticketId) : undefined;
    if (ticketId) tickets.delete(ticketId);
    const conversation =
      ticket && ticket.expires > Date.now() ? { id: ticket.conversationId } : ticketId ? null : await customerConversation(request);
    if (!conversation) return socket.close(4404, 'no conversation');
    hub.addCustomer(conversation.id, socket);
    socket.on('message', (raw) => {
      // The only thing customers send over the socket is "I'm typing"
      try {
        const event = JSON.parse(String(raw)) as { type?: string };
        if (event.type === 'typing') hub.toStaff({ type: 'typing', conversationId: conversation.id, from: 'customer' });
      } catch {
        /* ignore malformed frames */
      }
    });
  });

  // ---------- Staff ----------
  // Reading the inbox needs chat.view (read-only viewers too); everything that changes a chat needs chat.reply
  app.get('/admin/chats', async (request) => {
    const staff = requireStaff(request, 'chat.view');
    const { filter } = chatListQuerySchema.parse(request.query);
    return chats.list(filter, staff.id);
  });

  app.get('/admin/chats/unread', async (request) => {
    requireStaff(request, 'chat.view');
    return { count: await chats.unreadCount() };
  });

  app.get('/admin/chats/:id', async (request) => {
    requireStaff(request, 'chat.view');
    const { id } = idParams.parse(request.params);
    const chat = await chats.get(id);
    if (!chat) throw new ApiError(404, 'not_found', 'This conversation doesn’t exist.');
    return chat;
  });

  app.post('/admin/chats/:id/messages', async (request, reply) => {
    const staff = requireStaff(request, 'chat.reply');
    const { id } = idParams.parse(request.params);
    const { body } = chatMessageSchema.parse(request.body ?? {});
    const message = await chats.reply(id, staff, body);
    const event: ChatEvent = { type: 'message', conversationId: id, message };
    hub.toConversation(id, event);
    hub.toStaff(event);
    await publishSummary(id);
    return reply.status(201).send(message);
  });

  app.post('/admin/chats/:id/read', async (request, reply) => {
    requireStaff(request, 'chat.reply');
    const { id } = idParams.parse(request.params);
    await chats.markReadByStaff(id);
    hub.toConversation(id, { type: 'read', conversationId: id, by: 'staff' });
    await publishSummary(id);
    return reply.status(204).send();
  });

  app.post('/admin/chats/:id/assign', async (request) => {
    const staff = requireStaff(request, 'chat.reply');
    const { id } = idParams.parse(request.params);
    const { staffId } = z.object({ staffId: z.number().int().positive().nullable() }).parse(request.body ?? {});
    await chats.assign(id, staffId);
    await writeAudit(db, { actorId: staff.id, action: 'chat.assigned', entityType: 'chat', entityId: String(id), data: { staffId } });
    await publishSummary(id);
    return chats.get(id);
  });

  app.post('/admin/chats/:id/status', async (request) => {
    const staff = requireStaff(request, 'chat.reply');
    const { id } = idParams.parse(request.params);
    const { status } = z.object({ status: z.enum(['open', 'closed']) }).parse(request.body ?? {});
    await chats.setStatus(id, status);
    await writeAudit(db, { actorId: staff.id, action: status === 'closed' ? 'chat.closed' : 'chat.reopened', entityType: 'chat', entityId: String(id) });
    await publishSummary(id);
    return chats.get(id);
  });

  app.get('/admin/chats/ws', { websocket: true }, (socket, request) => {
    if (!originAllowed(request)) return socket.close(4403, 'origin');
    let staffName: string;
    let canReply: boolean;
    try {
      const staff = requireStaff(request, 'chat.view');
      staffName = staff.name;
      canReply = can(staff.role, 'chat.reply');
    } catch {
      return socket.close(4401, 'not signed in');
    }
    hub.addStaff(socket);
    socket.on('message', (raw) => {
      try {
        const event = JSON.parse(String(raw)) as { type?: string; conversationId?: number };
        if (canReply && event.type === 'typing' && typeof event.conversationId === 'number') {
          hub.toConversation(event.conversationId, { type: 'typing', conversationId: event.conversationId, from: 'staff', name: staffName.split(' ')[0] });
        }
      } catch {
        /* ignore malformed frames */
      }
    });
  });
};
