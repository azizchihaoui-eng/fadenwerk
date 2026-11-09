'use client';

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { usePathname } from 'next/navigation';
import { CHAT_MAX_LENGTH, startChatSchema, type ChatConversation, type ChatEvent, type ChatMessage } from '@fadenwerk/shared';
import { useAccount } from '@/components/account/AccountProvider';
import { ErrorSummary, TextArea, TextField } from '@/components/forms/Fields';
import { useForm } from '@/components/forms/useForm';
import { Button, cx } from '@/components/ui/Button';
import { ChatIcon, CloseIcon, SendIcon } from '@/components/ui/icons';
import { apiFetch } from '@/lib/client-api';
import formStyles from '@/components/forms/forms.module.scss';
import { OPEN_CHAT_EVENT } from './events';
import styles from './chat.module.scss';

/** Next's /api proxy doesn't carry WebSockets, so the socket goes straight to the API. */
function socketUrl() {
  if (process.env.NEXT_PUBLIC_CHAT_WS_URL) return process.env.NEXT_PUBLIC_CHAT_WS_URL;
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.hostname}:4000/api/v1/chat/ws`;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const orderFromPath = (path: string) => /\/orders\/(FW-\d+)/i.exec(path)?.[1]?.toUpperCase() ?? '';

function addMessage(conversation: ChatConversation, message: ChatMessage): ChatConversation {
  if (conversation.messages.some((m) => m.id === message.id)) return conversation;
  return { ...conversation, messages: [...conversation.messages, message] };
}

export function ChatWidget() {
  const pathname = usePathname();
  const { user } = useAccount();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const hidden = pathname.startsWith('/checkout');

  const refresh = useCallback(async () => {
    const res = await apiFetch<ChatConversation | null>('/chat/conversation');
    if (res.ok) setConversation(res.data);
    setLoaded(true);
  }, []);

  // Find an earlier chat (the cookie is httpOnly, so ask the API), and again after sign-in/out
  useEffect(() => {
    void refresh();
  }, [refresh, user?.id]);

  // Live updates while a conversation is open; reconnect with backoff if the socket drops
  const conversationId = conversation?.status === 'open' ? conversation.id : null;
  useEffect(() => {
    if (!conversationId) return;
    let stopped = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout>;
    let typingTimer: ReturnType<typeof setTimeout>;

    const connect = async () => {
      // A one-time ticket from the same-origin API proxy carries the chat cookie across to the socket host
      const ticket = await apiFetch<{ ticket: string }>('/chat/ws-ticket');
      if (stopped) return;
      const url = ticket.ok && typeof ticket.data?.ticket === 'string' ? `${socketUrl()}?ticket=${encodeURIComponent(ticket.data.ticket)}` : socketUrl();
      const socket = new WebSocket(url);
      socketRef.current = socket;
      socket.onopen = () => {
        attempt = 0;
        setConnected(true);
        void refresh(); // catch up on anything sent while we were away
      };
      socket.onmessage = (raw) => {
        const event = JSON.parse(String(raw.data)) as ChatEvent;
        if (event.type === 'message') {
          setConversation((c) => (c ? addMessage(c, event.message) : c));
          if (event.message.sender === 'staff') setTyping(null);
        } else if (event.type === 'typing' && event.from === 'staff') {
          setTyping(event.name ?? 'Our team');
          clearTimeout(typingTimer);
          typingTimer = setTimeout(() => setTyping(null), 4000);
        } else if (event.type === 'read' && event.by === 'staff') {
          const now = new Date().toISOString();
          setConversation((c) => (c ? { ...c, messages: c.messages.map((m) => (m.sender === 'customer' && !m.readAt ? { ...m, readAt: now } : m)) } : c));
        }
      };
      socket.onclose = (event) => {
        setConnected(false);
        socketRef.current = null;
        if (stopped || event.code === 4404 || event.code === 4403) return;
        retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempt++));
      };
    };
    void connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(typingTimer);
      socketRef.current?.close();
    };
  }, [conversationId, refresh]);

  // Without a socket (blocked by a proxy, say), poll while the panel is open
  useEffect(() => {
    if (!open || connected || !conversationId) return;
    const timer = setInterval(() => void refresh(), 10_000);
    return () => clearInterval(timer);
  }, [open, connected, conversationId, refresh]);

  const unread = conversation?.messages.filter((m) => m.sender === 'staff' && !m.readAt).length ?? 0;

  // Reading the panel marks staff replies as read
  useEffect(() => {
    if (!open || unread === 0) return;
    const now = new Date().toISOString();
    setConversation((c) => (c ? { ...c, messages: c.messages.map((m) => (m.sender === 'staff' && !m.readAt ? { ...m, readAt: now } : m)) } : c));
    void apiFetch('/chat/read', { method: 'POST' });
  }, [open, unread]);

  const show = useCallback(() => {
    setOpen(true);
    requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('textarea, input')?.focus());
  }, []);
  const hide = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_CHAT_EVENT, show);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, show);
  }, [show]);

  if (hidden) return null;

  const active = conversation && conversation.status === 'open' ? conversation : null;

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className={cx(styles.launcher, open && styles.launcherHidden)}
        onClick={show}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <ChatIcon size={22} />
        <span className={styles.launcherText}>Chat with us</span>
        {unread > 0 ? (
          <span className={styles.badge}>
            {unread}
            <span className="visually-hidden"> new {unread === 1 ? 'reply' : 'replies'}</span>
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          ref={panelRef}
          className={styles.panel}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          onKeyDown={(e) => {
            if (e.key === 'Escape') hide();
          }}
        >
          <header className={styles.head}>
            <div>
              <h2 id={titleId}>Chat with us</h2>
              <p>
                <span className={cx(styles.dot, connected && styles.dotLive)} aria-hidden="true" />
                Mon–Sat, 8:00–20:00 · usually replies within minutes
              </p>
            </div>
            <button type="button" className={styles.close} onClick={hide} aria-label="Close chat">
              <CloseIcon size={20} />
            </button>
          </header>

          {!loaded ? (
            <p className={styles.loading}>Loading…</p>
          ) : active ? (
            <Conversation conversation={active} typing={typing} socket={socketRef} onSent={(m) => setConversation((c) => (c ? addMessage(c, m) : c))} />
          ) : (
            <StartForm
              closedBefore={conversation?.status === 'closed'}
              defaults={{ name: user?.name ?? '', email: user?.email ?? '', orderNumber: orderFromPath(pathname) }}
              onStarted={setConversation}
            />
          )}
          <p className={styles.demo}>Demo shop: replies come from the back office of this project.</p>
        </div>
      ) : null}
    </>
  );
}

function StartForm({
  defaults,
  closedBefore,
  onStarted,
}: {
  defaults: { name: string; email: string; orderNumber: string };
  closedBefore: boolean;
  onStarted(conversation: ChatConversation): void;
}) {
  const form = useForm(startChatSchema, { ...defaults, message: '' });
  return (
    <form
      className={cx(formStyles.form, styles.start)}
      noValidate
      onSubmit={form.submit(async (data) => {
        const res = await apiFetch<ChatConversation>('/chat/conversations', { method: 'POST', body: JSON.stringify(data) });
        if (!res.ok) return res;
        onStarted(res.data);
      })}
    >
      <p className={styles.intro}>
        {closedBefore ? 'Your last chat was closed. Need anything else? ' : 'Questions about sizes, an order or a return? '}
        Write to us, a real person from our team answers.
      </p>
      <ErrorSummary form={form} labels={{ name: 'Name', email: 'E-mail', orderNumber: 'Order number', message: 'Message' }} />
      <TextField form={form} name="name" label="Your name" autoComplete="name" />
      <TextField form={form} name="email" label="E-mail" type="email" autoComplete="email" optional hint="So we can answer if you leave." />
      <TextField form={form} name="orderNumber" label="Order number" optional placeholder="FW-10482" />
      <TextArea form={form} name="message" label="How can we help?" rows={3} maxLength={CHAT_MAX_LENGTH} />
      <Button type="submit" full disabled={form.submitting}>
        {form.submitting ? 'Starting…' : 'Start chat'}
      </Button>
    </form>
  );
}

function Conversation({
  conversation,
  typing,
  socket,
  onSent,
}: {
  conversation: ChatConversation;
  typing: string | null;
  socket: React.RefObject<WebSocket | null>;
  onSent(message: ChatMessage): void;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);
  const composerId = useId();

  // Keep the newest message in view
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [conversation.messages.length, typing]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const res = await apiFetch<ChatMessage>('/chat/messages', { method: 'POST', body: JSON.stringify({ body }) });
    setSending(false);
    if (!res.ok) return setError(res.message);
    setDraft('');
    onSent(res.data);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const lastOwn = [...conversation.messages].reverse().find((m) => m.sender === 'customer');

  return (
    <>
      <div ref={logRef} className={styles.log} role="log" aria-live="polite" aria-label="Messages" tabIndex={0}>
        <ol className={styles.messages}>
          {conversation.messages.map((m) => (
            <li key={m.id} className={cx(styles.message, styles[m.sender])}>
              {m.sender === 'staff' ? <span className={styles.author}>{m.staffName?.split(' ')[0] ?? 'Fadenwerk'}, Fadenwerk team</span> : null}
              <p>{m.body}</p>
              <span className={styles.meta}>
                <span className="visually-hidden">{m.sender === 'customer' ? 'You, ' : ''}</span>
                <time dateTime={m.createdAt}>{time(m.createdAt)}</time>
                {m === lastOwn && m.readAt ? ' · Seen' : null}
              </span>
            </li>
          ))}
          {typing ? (
            <li className={styles.typing}>
              {typing} is typing<span aria-hidden="true">…</span>
            </li>
          ) : null}
        </ol>
      </div>
      <form
        className={styles.composer}
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label htmlFor={composerId} className="visually-hidden">
          Your message
        </label>
        <textarea
          id={composerId}
          value={draft}
          rows={1}
          maxLength={CHAT_MAX_LENGTH}
          placeholder="Write a message…"
          aria-describedby={error ? `${composerId}-error` : undefined}
          aria-invalid={error ? true : undefined}
          onKeyDown={onKeyDown}
          onChange={(e) => {
            setDraft(e.target.value);
            // Tell staff we're typing, at most every 2 seconds
            if (Date.now() - lastTyping.current > 2000 && socket.current?.readyState === WebSocket.OPEN) {
              lastTyping.current = Date.now();
              socket.current.send(JSON.stringify({ type: 'typing' }));
            }
          }}
        />
        <button type="submit" className={styles.send} disabled={!draft.trim() || sending} aria-label="Send message">
          <SendIcon size={20} />
        </button>
        {error ? (
          <p id={`${composerId}-error`} className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </>
  );
}
