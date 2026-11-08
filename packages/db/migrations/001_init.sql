-- Fadenwerk initial schema.
-- Money is integer cents. Times are timestamptz. Business rules that need code
-- (status workflow, return window) live in the API and are unit-tested;
-- the database guards the invariants it can check itself.

create extension if not exists pg_trgm;

create type department as enum ('women', 'men', 'unisex');
create type size_system as enum ('clothing', 'shoes', 'one_size');
create type user_role as enum ('customer', 'admin', 'support', 'warehouse');
create type sales_channel as enum ('web', 'mobile_web', 'marketplace', 'social');
create type order_status as enum ('paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded');
create type shipment_status as enum ('label_created', 'in_transit', 'out_for_delivery', 'delivered', 'exception');
create type return_status as enum ('requested', 'received', 'inspected', 'refunded', 'rejected');
create type return_reason as enum (
  'too_small', 'too_big', 'not_as_pictured', 'quality', 'changed_mind', 'arrived_late', 'wrong_item', 'other'
);
create type chat_status as enum ('open', 'closed');
create type chat_sender as enum ('customer', 'staff', 'system');

-- Key/value facts about this database, e.g. that it holds generated demo data.
create table meta (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- Catalogue ----------

create table lines (
  id          serial primary key,
  slug        text not null unique,
  name        text not null,
  description text not null
);

create table categories (
  id         serial primary key,
  slug       text not null unique,
  name       text not null,
  parent_id  int references categories (id),
  sort_order int not null default 0
);

create table colours (
  id   serial primary key,
  slug text not null unique,
  name text not null,
  hex  char(7) not null check (hex ~ '^#[0-9a-f]{6}$')
);

create table sizes (
  id         serial primary key,
  system     size_system not null,
  code       text not null,
  label      text not null,
  sort_order int not null,
  unique (system, code)
);

create table products (
  id               serial primary key,
  slug             text not null unique,
  name             text not null,
  description      text not null,
  department       department not null,
  category_id      int not null references categories (id),
  line_id          int not null references lines (id),
  size_system      size_system not null,
  price_cents      int not null check (price_cents > 0),
  compare_at_cents int check (compare_at_cents is null or compare_at_cents > price_cents),
  material         text not null,
  origin           text not null,
  care             text[] not null default '{}',
  published        boolean not null default true,
  created_at       timestamptz not null default now()
);
create index products_department_category_idx on products (department, category_id);
create index products_created_at_idx on products (created_at desc);
create index products_name_trgm_idx on products using gin (name gin_trgm_ops);

create table product_colours (
  product_id int not null references products (id) on delete cascade,
  colour_id  int not null references colours (id),
  position   int not null default 0,
  primary key (product_id, colour_id)
);

create table product_images (
  id         serial primary key,
  product_id int not null references products (id) on delete cascade,
  colour_id  int references colours (id),
  url        text not null,
  alt        text not null,
  position   int not null default 0,
  width      int,
  height     int,
  license    text,  -- licence of the photo, required for stock photos
  source     text   -- where the image came from
);
create index product_images_product_idx on product_images (product_id, colour_id, position);

-- A variant is one sellable SKU: product × colour × size.
create table variants (
  id             serial primary key,
  product_id     int not null references products (id) on delete cascade,
  colour_id      int not null references colours (id),
  size_id        int not null references sizes (id),
  sku            text not null unique,
  stock_on_hand  int not null default 0 check (stock_on_hand >= 0),
  stock_reserved int not null default 0 check (stock_reserved >= 0),
  constraint variants_reserved_le_on_hand check (stock_reserved <= stock_on_hand),
  unique (product_id, colour_id, size_id)
);
create index variants_product_idx on variants (product_id);

create table reviews (
  id          serial primary key,
  product_id  int not null references products (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  title       text not null,
  body        text not null,
  author_name text not null,
  created_at  timestamptz not null default now()
);
create index reviews_product_idx on reviews (product_id, created_at desc);

-- ---------- People ----------

create table users (
  id            serial primary key,
  email         text not null,
  name          text not null,
  password_hash text,  -- argon2id; null for seeded customers who never set a password
  role          user_role not null default 'customer',
  created_at    timestamptz not null default now()
);
create unique index users_email_lower_idx on users (lower(email));

create table addresses (
  id          serial primary key,
  user_id     int not null references users (id) on delete cascade,
  name        text not null,
  line1       text not null,
  line2       text,
  postal_code text not null,
  city        text not null,
  country     char(2) not null default 'DE',
  is_default  boolean not null default false
);
create index addresses_user_idx on addresses (user_id);

-- ---------- Orders ----------

create table orders (
  id               serial primary key,
  number           text not null unique,
  user_id          int references users (id),  -- null for guest checkout
  email            text not null,
  channel          sales_channel not null,
  status           order_status not null,
  subtotal_cents   int not null check (subtotal_cents >= 0),
  shipping_cents   int not null default 0 check (shipping_cents >= 0),
  total_cents      int not null check (total_cents = subtotal_cents + shipping_cents),
  currency         char(3) not null default 'EUR',
  shipping_address jsonb not null,
  placed_at        timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index orders_placed_at_idx on orders (placed_at desc);
create index orders_status_idx on orders (status);
create index orders_user_idx on orders (user_id);

create table order_items (
  id               serial primary key,
  order_id         int not null references orders (id) on delete cascade,
  variant_id       int not null references variants (id),
  -- Snapshot of what was bought, so later catalogue edits don't change past orders
  product_name     text not null,
  colour_name      text not null,
  size_label       text not null,
  unit_price_cents int not null check (unit_price_cents > 0),
  quantity         int not null check (quantity > 0)
);
create index order_items_order_idx on order_items (order_id);
create index order_items_variant_idx on order_items (variant_id);

create table order_status_history (
  id          serial primary key,
  order_id    int not null references orders (id) on delete cascade,
  from_status order_status,
  to_status   order_status not null,
  changed_by  int references users (id),  -- null = system / customer
  changed_at  timestamptz not null default now()
);
create index order_status_history_order_idx on order_status_history (order_id, changed_at);

-- ---------- Deliveries ----------

create table shipments (
  id              serial primary key,
  order_id        int not null references orders (id) on delete cascade,
  carrier         text not null,
  tracking_number text not null unique,
  status          shipment_status not null,
  shipped_at      timestamptz not null,
  expected_at     timestamptz not null,
  delivered_at    timestamptz
);
create index shipments_order_idx on shipments (order_id);
create index shipments_status_idx on shipments (status, expected_at);

create table shipment_events (
  id          serial primary key,
  shipment_id int not null references shipments (id) on delete cascade,
  status      shipment_status not null,
  description text not null,
  location    text,
  occurred_at timestamptz not null
);
create index shipment_events_shipment_idx on shipment_events (shipment_id, occurred_at);

-- ---------- Returns ----------

create table returns (
  id           serial primary key,
  rma_number   text not null unique,
  order_id     int not null references orders (id),
  status       return_status not null,
  refund_cents int check (refund_cents is null or refund_cents >= 0),
  note         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index returns_order_idx on returns (order_id);
create index returns_status_idx on returns (status, created_at);

create table return_items (
  id            serial primary key,
  return_id     int not null references returns (id) on delete cascade,
  order_item_id int not null references order_items (id),
  quantity      int not null check (quantity > 0),
  reason        return_reason not null,
  comment       text
);
create index return_items_return_idx on return_items (return_id);

-- ---------- Live chat ----------

create table chat_conversations (
  id              serial primary key,
  user_id         int references users (id),
  guest_name      text,
  guest_email     text,
  order_id        int references orders (id),
  status          chat_status not null default 'open',
  assigned_to     int references users (id),
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint chat_has_customer check (user_id is not null or guest_name is not null)
);
create index chat_conversations_status_idx on chat_conversations (status, last_message_at desc);

create table chat_messages (
  id              serial primary key,
  conversation_id int not null references chat_conversations (id) on delete cascade,
  sender          chat_sender not null,
  staff_id        int references users (id),
  body            text not null check (length(body) between 1 and 4000),
  created_at      timestamptz not null default now(),
  read_at         timestamptz
);
create index chat_messages_conversation_idx on chat_messages (conversation_id, created_at);

-- ---------- Audit ----------

create table audit_log (
  id          bigserial primary key,
  actor_id    int references users (id),
  action      text not null,
  entity_type text not null,
  entity_id   text not null,
  data        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index audit_log_entity_idx on audit_log (entity_type, entity_id, created_at desc);
create index audit_log_created_idx on audit_log (created_at desc);
