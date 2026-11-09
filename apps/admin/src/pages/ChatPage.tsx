import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { MessageSquareText, SendHorizontal } from 'lucide-react';
import { CANNED_ANSWERS, CHAT_FILTERS, CHAT_MAX_LENGTH, type ChatConversationSummary, type ChatFilter, type ChatMessage, type StaffChatDetail } from '@fadenwerk/shared';
import { BackLink, Button, cx, EmptyState, ErrorState, PageHeader, SkeletonRows, StatusPill } from '@/components/ui';
import { api, post } from '@/lib/api';
import { fillTemplate, sendTyping, useCustomerTyping } from '@/lib/chat';
import { date, money } from '@/lib/format';
import { useCan, useStaff } from '@/lib/staff';
import type { OrderStatus } from '@fadenwerk/shared';
import ui from '@/components/ui.module.scss';
import styles from './chat.module.scss';

const FILTER_LABEL: Record<ChatFilter, string> = { open: 'Open', mine: 'Mine', unassigned: 'Unassigned', closed: 'Closed' };

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/** "14:05" today, "3 Nov" before. */
function when(iso: string) {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? time(iso) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function ChatPage() {
  const { id } = useParams();
  const conversationId = id ? Number(id) : null;
  const [params, setParams] = useSearchParams();
  const filter = (params.get('filter') as ChatFilter | null) ?? 'open';

  const list = useQuery({
    queryKey: ['chats', filter],
    queryFn: () => api<ChatConversationSummary[]>(`/admin/chats?filter=${filter}`),
  });

  return (
    <>
      <PageHeader title="Chat" description="Live conversations with customers. Type “/” in a reply for ready-made answers." />
      <div className={cx(styles.inbox, conversationId !== null && styles.hasOpen)}>
        <section className={styles.listPane} aria-label="Conversations">
          <div className={styles.filters} role="tablist" aria-label="Show">
            {CHAT_FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setParams(f === 'open' ? {} : { filter: f })}>
                {FILTER_LABEL[f]}
              </button>
            ))}
          </div>
          {list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : null}
          {list.isPending ? <SkeletonRows rows={6} height={64} /> : null}
          {list.data && list.data.length === 0 ? (
            <EmptyState title={filter === 'closed' ? 'No closed chats' : 'No conversations here'}>{filter === 'open' ? 'New chats appear here the moment a customer writes.' : null}</EmptyState>
          ) : null}
          {list.data && list.data.length > 0 ? (
            <ul className={styles.list}>
              {list.data.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/chat/${c.id}${filter === 'open' ? '' : `?filter=${filter}`}`}
                    className={cx(styles.item, c.id === conversationId && styles.current, c.unread > 0 && styles.unread)}
                    aria-current={c.id === conversationId ? 'page' : undefined}
                  >
                    <span className={styles.itemHead}>
                      <b>{c.customerName}</b>
                      {c.lastMessage ? <time dateTime={c.lastMessage.at}>{when(c.lastMessage.at)}</time> : null}
                    </span>
                    <span className={styles.preview}>
                      {c.lastMessage ? `${c.lastMessage.sender === 'staff' ? 'You: ' : ''}${c.lastMessage.body}` : 'No messages yet'}
                    </span>
                    <span className={styles.itemMeta}>
                      {c.orderNumber ? <span className="mono">{c.orderNumber}</span> : null}
                      <span>{c.assignedTo ? c.assignedTo.name.split(' ')[0] : 'Unassigned'}</span>
                      {c.unread > 0 ? (
                        <span className={styles.count}>
                          {c.unread}
                          <span className="visually-hidden"> unread</span>
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {conversationId ? (
          <Conversation key={conversationId} id={conversationId} filter={filter} />
        ) : (
          <div className={styles.placeholder}>
            <MessageSquareText size={28} aria-hidden="true" />
            <p>Pick a conversation to read and reply.</p>
          </div>
        )}
      </div>
    </>
  );
}

function Conversation({ id, filter }: { id: number; filter: ChatFilter }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { data: me } = useStaff();
  const canReply = useCan()('chat.reply'); // read-only viewers see the conversation, nothing more
  const typing = useCustomerTyping(id);
  const query = useQuery({ queryKey: ['chat', id], queryFn: () => api<StaffChatDetail>(`/admin/chats/${id}`) });
  const chat = query.data;
  const logRef = useRef<HTMLDivElement>(null);

  const refreshLists = () => {
    client.invalidateQueries({ queryKey: ['chats'] });
    client.invalidateQueries({ queryKey: ['chats-unread'] });
  };

  // Opening a conversation marks the customer's messages as read
  const unread = chat?.unread ?? 0;
  useEffect(() => {
    if (unread === 0 || !canReply) return;
    void post(`/admin/chats/${id}/read`).then(refreshLists);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, unread]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [chat?.messages.length, typing]);

  const assign = useMutation({
    mutationFn: (staffId: number | null) => post<StaffChatDetail>(`/admin/chats/${id}/assign`, { staffId }),
    onSuccess: (updated) => {
      client.setQueryData(['chat', id], updated);
      refreshLists();
    },
  });
  const setStatus = useMutation({
    mutationFn: (status: 'open' | 'closed') => post<StaffChatDetail>(`/admin/chats/${id}/status`, { status }),
    onSuccess: (updated) => {
      client.setQueryData(['chat', id], updated);
      refreshLists();
    },
  });

  const back = `/chat${filter === 'open' ? '' : `?filter=${filter}`}`;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!chat) return <SkeletonRows rows={6} height={56} />;

  const mine = chat.assignedTo?.id === me?.id;
  const lastStaff = [...chat.messages].reverse().find((m) => m.sender === 'staff');

  return (
    <>
      <section className={styles.threadPane} aria-labelledby="chat-title">
        <header className={styles.threadHead}>
          <div className={styles.backMobile}>
            <BackLink to={back}>All chats</BackLink>
          </div>
          <div>
            <h2 id="chat-title">{chat.customerName}</h2>
            <p className={ui.muted}>
              {chat.status === 'closed' ? 'Closed · ' : ''}
              {chat.assignedTo ? `Assigned to ${mine ? 'you' : chat.assignedTo.name}` : 'Nobody assigned yet'}
            </p>
          </div>
          {canReply ? (
            <div className={styles.threadActions}>
              {!mine && chat.status === 'open' ? (
                <Button size="sm" onClick={() => assign.mutate(me!.id)} disabled={assign.isPending}>
                  Assign to me
                </Button>
              ) : null}
              {mine && chat.status === 'open' ? (
                <Button size="sm" variant="ghost" onClick={() => assign.mutate(null)} disabled={assign.isPending}>
                  Unassign
                </Button>
              ) : null}
              <Button
                size="sm"
                variant={chat.status === 'open' ? 'secondary' : 'primary'}
                onClick={() => {
                  setStatus.mutate(chat.status === 'open' ? 'closed' : 'open');
                  if (chat.status === 'open' && filter !== 'closed') navigate(back);
                }}
                disabled={setStatus.isPending}
              >
                {chat.status === 'open' ? 'Close chat' : 'Reopen'}
              </Button>
            </div>
          ) : null}
        </header>

        <div ref={logRef} className={styles.log} role="log" aria-live="polite" aria-label={`Messages with ${chat.customerName}`} tabIndex={0}>
          <ol className={styles.messages}>
            {chat.messages.map((m, i) => {
              const newDay = i === 0 || new Date(m.createdAt).toDateString() !== new Date(chat.messages[i - 1]!.createdAt).toDateString();
              return (
                <MessageRow key={m.id} message={m} dayLabel={newDay ? date(m.createdAt) : null} seen={m === lastStaff && !!m.readAt} />
              );
            })}
            {typing ? <li className={styles.typing}>{chat.customerName.split(' ')[0]} is typing…</li> : null}
          </ol>
        </div>

        {!canReply ? (
          <p className={styles.closedNote}>Read-only access: you can follow conversations but not reply.</p>
        ) : chat.status === 'open' ? (
          <Composer chat={chat} onSent={refreshLists} />
        ) : (
          <p className={styles.closedNote}>This chat is closed. Reopen it to reply.</p>
        )}
      </section>

      <aside className={styles.infoPane} aria-label="Customer">
        <h2>Customer</h2>
        <p>
          {chat.customer.id ? <Link to={`/customers/${chat.customer.id}`}>{chat.customer.name}</Link> : `${chat.customer.name} (guest)`}
          {chat.customer.email ? (
            <>
              <br />
              <span className={ui.muted}>{chat.customer.email}</span>
            </>
          ) : null}
        </p>
        {chat.orderNumber ? (
          <>
            <h3>Asking about</h3>
            <p>
              <Link to={`/orders/${chat.orderNumber}`} className="mono">
                {chat.orderNumber}
              </Link>
            </p>
          </>
        ) : null}
        <h3>Recent orders</h3>
        {chat.customer.orders.length ? (
          <ul className={styles.orders}>
            {chat.customer.orders.map((o) => (
              <li key={o.number}>
                <Link to={`/orders/${o.number}`} className="mono">
                  {o.number}
                </Link>
                <span className={ui.muted}>
                  {date(o.placedAt)} · {money(o.total)}
                </span>
                <StatusPill status={o.status as OrderStatus} />
              </li>
            ))}
          </ul>
        ) : (
          <p className={ui.muted}>No orders found for this customer.</p>
        )}
        <p className={ui.muted}>Started {date(chat.createdAt)}</p>
      </aside>
    </>
  );
}

function MessageRow({ message: m, dayLabel, seen }: { message: ChatMessage; dayLabel: string | null; seen: boolean }) {
  return (
    <>
      {dayLabel ? (
        <li className={styles.day} aria-hidden="true">
          {dayLabel}
        </li>
      ) : null}
      <li className={cx(styles.message, styles[m.sender])}>
        {m.sender === 'staff' ? <span className={styles.author}>{m.staffName}</span> : null}
        <p>{m.body}</p>
        <span className={styles.meta}>
          <time dateTime={m.createdAt}>{time(m.createdAt)}</time>
          {seen ? ' · Seen' : ''}
        </span>
      </li>
    </>
  );
}

/** Reply box. "/" at the start opens the canned answers; arrows pick, Enter inserts. */
function Composer({ chat, onSent }: { chat: StaffChatDetail; onSent(): void }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState('');
  const [active, setActive] = useState(0);
  const textId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);

  const slash = draft.startsWith('/') ? draft.slice(1).toLowerCase() : null;
  const matches = useMemo(
    () => (slash === null ? [] : CANNED_ANSWERS.filter((a) => a.key.includes(slash) || a.title.toLowerCase().includes(slash))),
    [slash],
  );
  const menuOpen = slash !== null && matches.length > 0;

  const send = useMutation({
    mutationFn: (body: string) => post<ChatMessage>(`/admin/chats/${chat.id}/messages`, { body }),
    onSuccess: (message) => {
      client.setQueryData<StaffChatDetail>(['chat', chat.id], (c) => (c && !c.messages.some((m) => m.id === message.id) ? { ...c, messages: [...c.messages, message] } : c));
      client.invalidateQueries({ queryKey: ['chat', chat.id] }); // picks up the auto-assignment
      setDraft('');
      onSent();
    },
  });

  const pick = (index: number) => {
    const answer = matches[index];
    if (!answer) return;
    setDraft(fillTemplate(answer.text, chat.customerName));
    setActive(0);
    textarea.current?.focus();
  };

  const submit = () => {
    const body = draft.trim();
    if (body && !send.isPending && !menuOpen) send.mutate(body);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (menuOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pick(active);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDraft('');
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form
      className={styles.composer}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {menuOpen ? (
        <ul id={`${textId}-answers`} role="listbox" aria-label="Ready-made answers" className={styles.answers}>
          {matches.map((a, i) => (
            <li
              key={a.key}
              id={`${textId}-answer-${a.key}`}
              role="option"
              aria-selected={i === active}
              className={cx(i === active && styles.activeAnswer)}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus in the textarea
                pick(i);
              }}
            >
              <b>/{a.key}</b> {a.title}
              <span>{fillTemplate(a.text, chat.customerName)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <label htmlFor={textId} className="visually-hidden">
        Reply to {chat.customerName}
      </label>
      <textarea
        ref={textarea}
        id={textId}
        value={draft}
        rows={2}
        maxLength={CHAT_MAX_LENGTH}
        placeholder={`Reply to ${chat.customerName.split(' ')[0]}…  (“/” for ready-made answers)`}
        role="combobox"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? `${textId}-answers` : undefined}
        aria-autocomplete="list"
        aria-activedescendant={menuOpen && matches[active] ? `${textId}-answer-${matches[active]!.key}` : undefined}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setDraft(e.target.value);
          setActive(0);
          sendTyping(chat.id);
        }}
      />
      <button type="submit" className={styles.send} disabled={!draft.trim() || send.isPending || menuOpen} aria-label="Send reply">
        <SendHorizontal size={18} aria-hidden="true" />
      </button>
      {send.error ? (
        <p className={styles.error} role="alert">
          {send.error.message}
        </p>
      ) : null}
    </form>
  );
}
