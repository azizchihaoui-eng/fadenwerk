-- Shopping bags. A guest's bag is identified by a random id in an httpOnly cookie.
-- Stock is not reserved here; that happens at checkout (milestone 3).

create table carts (
  id         uuid primary key,
  user_id    int references users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index carts_user_idx on carts (user_id);

create table cart_items (
  cart_id    uuid not null references carts (id) on delete cascade,
  variant_id int not null references variants (id),
  quantity   int not null check (quantity between 1 and 10),
  added_at   timestamptz not null default now(),
  primary key (cart_id, variant_id)
);
