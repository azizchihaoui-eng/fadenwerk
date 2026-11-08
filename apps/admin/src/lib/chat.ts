import { useEffect, useState } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { ChatConversationSummary, ChatEvent, StaffChatDetail } from '@fadenwerk/shared';
import { api } from './api';
import { useCan } from './staff';

/**
 * One WebSocket per open back office tab. Events go straight into the TanStack Query cache,
 * so the inbox, the open conversation and the unread badge all update by themselves.
 */
let socket: WebSocket | null = null;
const typingListeners = new Set<(conversationId: number, name: string | null) => void>();

function apply(client: QueryClient, event: ChatEvent) {
  switch (event.type) {
    case 'message':
      client.setQueryData<StaffChatDetail>(['chat', event.conversationId], (chat) =>
        chat && !chat.messages.some((m) => m.id === event.message.id) ? { ...chat, messages: [...chat.messages, event.message] } : chat,
      );
      if (event.message.sender === 'customer') typingListeners.forEach((l) => l(event.conversationId, null));
      break;
    case 'conversation':
      // Patch the summary in every cached list; lists it should newly appear in reload
      client.setQueriesData<ChatConversationSummary[]>({ queryKey: ['chats'] }, (list) =>
        list?.map((c) => (c.id === event.conversation.id ? event.conversation : c)),
      );
      client.invalidateQueries({ queryKey: ['chats'] });
      client.invalidateQueries({ queryKey: ['chats-unread'] });
      client.setQueryData<StaffChatDetail>(['chat', event.conversation.id], (chat) => (chat ? { ...chat, ...event.conversation, messages: chat.messages } : chat));
      break;
    case 'typing':
      if (event.from === 'customer') typingListeners.forEach((l) => l(event.conversationId, 'customer'));
      break;
    case 'read':
      if (event.by === 'customer') {
        const now = new Date().toISOString();
        client.setQueryData<StaffChatDetail>(['chat', event.conversationId], (chat) =>
          chat ? { ...chat, messages: chat.messages.map((m) => (m.sender === 'staff' && !m.readAt ? { ...m, readAt: now } : m)) } : chat,
        );
      }
      break;
  }
}

/** Mounted once in the shell for staff who can answer chats. Reconnects with backoff. */
export function useChatLive() {
  const can = useCan();
  const client = useQueryClient();
  const allowed = can('chat.reply');
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    let stopped = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout>;
    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${protocol}://${window.location.host}/api/v1/admin/chats/ws`);
      socket = ws;
      ws.onopen = () => {
        attempt = 0;
        setConnected(true);
        // Catch up on anything missed while disconnected
        client.invalidateQueries({ queryKey: ['chats'] });
        client.invalidateQueries({ queryKey: ['chat'] });
        client.invalidateQueries({ queryKey: ['chats-unread'] });
      };
      ws.onmessage = (raw) => apply(client, JSON.parse(String(raw.data)) as ChatEvent);
      ws.onclose = (e) => {
        setConnected(false);
        if (socket === ws) socket = null;
        if (stopped || e.code === 4401 || e.code === 4403) return;
        retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempt++));
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket?.close();
      socket = null;
    };
  }, [allowed, client]);

  return connected;
}

/** Unread customer messages across all open chats, for the nav badge. Polls as a fallback to the socket. */
export function useUnreadChats() {
  const can = useCan();
  return useQuery({
    queryKey: ['chats-unread'],
    queryFn: () => api<{ count: number }>('/admin/chats/unread'),
    enabled: can('chat.reply'),
    refetchInterval: 60_000,
    select: (d) => d.count,
  });
}

/** True for a few seconds after the customer in this conversation typed. */
export function useCustomerTyping(conversationId: number | null) {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!conversationId) return;
    let timer: ReturnType<typeof setTimeout>;
    const listener = (id: number, who: string | null) => {
      if (id !== conversationId) return;
      clearTimeout(timer);
      setTyping(who !== null);
      if (who) timer = setTimeout(() => setTyping(false), 4000);
    };
    typingListeners.add(listener);
    return () => {
      clearTimeout(timer);
      typingListeners.delete(listener);
      setTyping(false);
    };
  }, [conversationId]);
  return typing;
}

let lastTyping = 0;
/** Tell the customer someone is writing (at most every 2 seconds). */
export function sendTyping(conversationId: number) {
  if (Date.now() - lastTyping < 2000 || socket?.readyState !== WebSocket.OPEN) return;
  lastTyping = Date.now();
  socket.send(JSON.stringify({ type: 'typing', conversationId }));
}

/** Fills in a canned answer: {name} becomes the customer's first name. */
export function fillTemplate(text: string, customerName: string) {
  return text.replace(/\{name\}/g, customerName.split(' ')[0] ?? '');
}
