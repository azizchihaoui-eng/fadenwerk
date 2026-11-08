-- Back office (milestone 4).

-- Visits per day and channel, for the conversion KPI (orders ÷ visits).
-- In the demo these are generated; a real shop would import them from its analytics.
create table daily_traffic (
  day      date not null,
  channel  sales_channel not null,
  sessions int not null check (sessions >= 0),
  primary key (day, channel)
);

-- Lists in the back office filter by these
create index orders_channel_placed_idx on orders (channel, placed_at desc);
create index orders_email_lower_idx on orders (lower(email));
create index users_role_idx on users (role);
