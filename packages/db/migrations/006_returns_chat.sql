-- Returns flow, deliveries and live chat (milestone 5).

-- A guest's chat is opened again with a random token kept in an httpOnly cookie; only its hash is stored.
alter table chat_conversations add column access_token_hash char(64);
create unique index chat_conversations_token_idx on chat_conversations (access_token_hash) where access_token_hash is not null;
create index chat_conversations_user_idx on chat_conversations (user_id, last_message_at desc);
create index chat_messages_unread_idx on chat_messages (conversation_id) where read_at is null and sender = 'customer';

-- "How much of this line was returned already?"
create index return_items_order_item_idx on return_items (order_item_id);

-- Late-delivery views filter on these
create index shipments_expected_open_idx on shipments (expected_at) where delivered_at is null;
