-- Accounts, checkout, payments and forms (milestone 3).

-- Login sessions. Only a SHA-256 hash of the session token is stored, so a database
-- leak doesn't hand out valid cookies.
create table sessions (
  token_hash   char(64) primary key,
  user_id      int not null references users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  user_agent   text
);
create index sessions_user_idx on sessions (user_id);
create index sessions_expires_idx on sessions (expires_at);

-- Checkout details on orders
create type shipping_method as enum ('standard', 'express');

alter table orders
  add column shipping_method   shipping_method not null default 'standard',
  add column idempotency_key   uuid unique,      -- one checkout attempt = at most one order
  add column access_token_hash char(64),         -- lets a guest open their order page
  add column newsletter_opt_in boolean not null default false;

-- Payments from the mock provider. Never a full card number: brand and last 4 digits only.
create type payment_method as enum ('card', 'invoice');
create type payment_status as enum ('authorized', 'captured', 'declined', 'refunded');

create table payments (
  id           serial primary key,
  order_id     int references orders (id) on delete cascade,
  provider     text not null default 'mock',
  method       payment_method not null,
  status       payment_status not null,
  amount_cents int not null check (amount_cents >= 0),
  card_brand   text,
  card_last4   char(4),
  reference    text not null unique,
  created_at   timestamptz not null default now()
);
create index payments_order_idx on payments (order_id);

-- Saved wishlist for logged-in customers (guests keep theirs in the browser)
create table wishlist_items (
  user_id    int not null references users (id) on delete cascade,
  product_id int not null references products (id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Forms
create table contact_messages (
  id           serial primary key,
  name         text not null,
  email        text not null,
  topic        text not null check (topic in ('order', 'returns', 'product', 'other')),
  order_number text,
  message      text not null check (length(message) between 10 and 2000),
  user_id      int references users (id) on delete set null,
  status       text not null default 'new' check (status in ('new', 'answered', 'closed')),
  created_at   timestamptz not null default now()
);
create index contact_messages_status_idx on contact_messages (status, created_at desc);

create table newsletter_subscribers (
  email         text primary key,
  department    text check (department in ('women', 'men')),
  status        text not null default 'pending' check (status in ('pending', 'confirmed', 'unsubscribed')),
  source        text not null default 'footer',
  subscribed_at timestamptz not null default now()
);
