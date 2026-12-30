-- Indian Cottage service system. Tables live in the private schema "app"; browsers can only call the
-- functions at the bottom, which check the sign-in, the staff PIN session and the person's role.
create schema if not exists app;
revoke all on schema app from public;

create table app.clock(one bool primary key default true check (one), rev bigint not null default 1);
insert into app.clock default values;
create table app.members(user_id uuid primary key references auth.users on delete cascade, at timestamptz not null default now());
create table app.setup(code_hash text not null);
create table app.settings(id int primary key default 1 check (id = 1), data jsonb not null, rev bigint);
create table app.staff(id uuid primary key, name text not null check (length(name) between 1 and 40), role text not null check (role in ('manager','floor','kitchen','driver')), pin text not null, rate int not null default 0 check (rate between 0 and 100000), active bool not null default true, rev bigint);
create table app.desk(token uuid primary key default gen_random_uuid(), staff_id uuid not null references app.staff, at timestamptz not null default now());
create table app.tries(at timestamptz not null default now());
create table app.stock(id text primary key, name text not null, amount int check (amount >= 0), low int not null default 10, start int not null default 0 check (start >= 0), cost int not null default 0 check (cost >= 0), rev bigint);
create table app.items(id text primary key, cat text not null, grp text not null default '', name text not null check (length(name) between 1 and 80), descr text not null default '', price int not null check (price between 0 and 100000), cut text not null default '', stock text references app.stock, kitchen bool not null default true, off bool not null default false, ran_out bool not null default false, popular bool not null default false, hidden bool not null default false, sort int not null default 0, rev bigint);
create table app.tables(id int primary key check (id between 1 and 99), seats int not null check (seats between 1 and 12), x int not null, y int not null, gone bool not null default false, rev bigint);
create table app.bookings(id uuid primary key, day date not null, time int not null check (time between 0 and 1439), name text not null check (length(name) between 1 and 40), phone text not null default '', party int not null check (party between 1 and 99), note text not null default '', state text not null default 'booked' check (state in ('asked','booked','seated','cancelled','noshow')), rev bigint);
create table app.sittings(id uuid primary key, tables int[] not null, party int not null check (party between 1 and 99), name text not null, booking uuid references app.bookings, at timestamptz not null default now(), closed timestamptz, disc int not null default 0 check (disc between 0 and 100), rev bigint);
create table app.orders(id uuid primary key, type text not null check (type in ('table','collection','delivery')), sitting uuid references app.sittings, name text not null default '', phone text not null default '', addr text not null default '', src text not null default '', allergy text not null default '', at timestamptz not null default now(), due timestamptz, status text not null default 'cooking' check (status in ('held','cooking','ready','done','cancelled')), lines jsonb not null, off_pct int not null default 0, off_min int not null default 0, fee int not null default 0, disc int not null default 0 check (disc between 0 and 100), closed timestamptz, by_staff uuid references app.staff, rev bigint, check ((type = 'table') = (sitting is not null)));
create table app.payments(id uuid primary key, sitting uuid references app.sittings, order_id uuid references app.orders, type text not null, how text not null check (how in ('card','cash')), amt int not null check (amt <> 0), at timestamptz not null default now(), refund_of uuid references app.payments, undone bool not null default false, by_staff uuid references app.staff, rev bigint);
create table app.shifts(id uuid primary key, staff_id uuid not null references app.staff, start timestamptz not null default now(), stop timestamptz, rev bigint, check (stop is null or stop >= start));
create table app.rota(id text primary key, staff_id uuid not null references app.staff, day date not null, shift text not null check (shift in ('Off','Lunch','Evening','All day')), rev bigint);
create table app.ops(uid uuid primary key, at timestamptz not null default now(), staff uuid references app.staff, kind text not null, a jsonb not null, via text not null default '', rev bigint);
-- "Needs your OK": what waits for a manager, and what they said
create table app.asks(id text primary key, kind text not null, title text not null, why text not null default '', data jsonb not null default '{}', state text not null default 'open' check (state in ('open','yes','no')), at timestamptz not null default now(), by_staff uuid references app.staff, done_by uuid references app.staff, done_at timestamptz, rev bigint);
create table app.messages(id uuid primary key, via text not null, name text not null check (length(name) between 1 and 60), contact text not null default '', text text not null check (length(text) between 1 and 2000), stars int check (stars between 1 and 5), reply text not null default '', state text not null default 'new' check (state in ('new','callback','answered')), at timestamptz not null default now(), by_staff uuid references app.staff, rev bigint);
create table app.people(phone text primary key check (phone ~ '^\d{10,15}$'), name text not null default '', note text not null default '', rev bigint);
create table app.supplies(id uuid primary key, stock text not null references app.stock, qty int not null check (qty between 1 and 10000), cost int not null default 0, at timestamptz not null default now(), arrived timestamptz, by_staff uuid references app.staff, rev bigint);
create table app.uses(at timestamptz not null default now());

create index on app.orders(at); create index on app.orders(sitting); create index on app.orders(phone); create index on app.orders(by_staff);
create index on app.payments(at); create index on app.payments(sitting); create index on app.payments(order_id); create index on app.payments(refund_of); create index on app.payments(by_staff);
create index on app.bookings(day); create index on app.sittings(closed); create index on app.sittings(booking); create index on app.shifts(staff_id); create index on app.rota(staff_id); create index on app.desk(staff_id); create index on app.items(stock); create index on app.ops(at); create index on app.ops(staff); create index on app.asks(state); create index on app.asks(by_staff); create index on app.asks(done_by); create index on app.messages(at); create index on app.messages(by_staff); create index on app.supplies(stock); create index on app.supplies(by_staff);
create unique index one_open_shift on app.shifts(staff_id) where stop is null;

create function app.stamp() returns trigger language plpgsql set search_path = '' as $$
begin new.rev := (select rev from app.clock); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['settings','staff','stock','items','tables','bookings','sittings','orders','payments','shifts','rota','ops','asks','messages','people','supplies'] loop
    execute format('create trigger stamp before insert or update on app.%I for each row execute function app.stamp()', t);
    execute format('create index on app.%I(rev)', t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'app' loop execute format('alter table app.%I enable row level security', t); end loop;
end $$;

create function app.total(l jsonb) returns int language sql immutable set search_path = '' as
$$ select coalesce(sum((x->>'p')::int * (x->>'q')::int), 0)::int from jsonb_array_elements(l) x $$;
create function app.less(t int, pct int) returns int language sql immutable set search_path = '' as $$ select t - round(t * pct / 100.0)::int $$;
-- What one takeaway order, or one sitting, still owes
create function app.owed_order(o app.orders) returns int language sql stable set search_path = '' as $$
  select app.less(t - case when t >= o.off_min then round(t * o.off_pct / 100.0)::int else 0 end + case when t > 0 then o.fee else 0 end, o.disc)
    - coalesce((select sum(amt) from app.payments where order_id = o.id and not undone), 0)::int
  from (select case when o.status = 'cancelled' then 0 else app.total(o.lines) end t) x $$;
create function app.owed_sitting(s app.sittings) returns int language sql stable set search_path = '' as $$
  select app.less(coalesce((select sum(app.total(lines)) from app.orders where sitting = s.id and status <> 'cancelled'), 0)::int, s.disc)
    - coalesce((select sum(amt) from app.payments where sitting = s.id and not undone), 0)::int $$;

create function app.member() returns void language plpgsql stable security definer set search_path = '' as $$
begin if auth.uid() is null or not exists (select 1 from app.members where user_id = auth.uid()) then raise exception 'This sign-in is not linked to the restaurant.' using errcode = '42501'; end if; end $$;
create function app.who(k uuid) returns app.staff language plpgsql stable security definer set search_path = '' as $$
declare s app.staff; begin
  perform app.member();
  select st.* into s from app.desk d join app.staff st on st.id = d.staff_id where d.token = k and d.at > now() - interval '16 hours' and st.active;
  if s.id is null then raise exception 'Enter your PIN again.' using errcode = '28000'; end if;
  return s; end $$;
create function app.put_stock(l jsonb, sign int) returns void language sql set search_path = '' as $$
  update app.stock s set amount = greatest(0, s.amount + sign * n.n) from (
    select i.stock, sum((x->>'q')::int)::int n from jsonb_array_elements(l) x
    cross join lateral (select x->>'id' id union all select jsonb_array_elements_text(coalesce(x->'parts', '[]'))) d
    join app.items i on i.id = d.id where i.stock is not null group by 1) n
  where s.id = n.stock and s.amount is not null $$;

create function app.save_item(a jsonb) returns void language sql set search_path = '' as $$
  insert into app.items(id, cat, grp, name, descr, price, cut, stock, kitchen, hidden, popular, sort)
  values (a->>'id', trim(a->>'cat'), coalesce(a->>'grp', ''), trim(a->>'name'), coalesce(a->>'descr', ''), (a->>'price')::int, coalesce(a->>'cut', ''), nullif(a->>'stock', ''), coalesce((a->>'kitchen')::bool, true), coalesce((a->>'hidden')::bool, false), coalesce((a->>'popular')::bool, false), coalesce((a->>'sort')::int, 9999))
  on conflict (id) do update set cat = excluded.cat, name = excluded.name, descr = excluded.descr, price = excluded.price, stock = excluded.stock, kitchen = excluded.kitchen, hidden = excluded.hidden, popular = coalesce((a->>'popular')::bool, app.items.popular) $$;
-- The stock helper: stops selling what has run out, brings it back when it is counted in, and starts the buying list early
create function app.watch_stock() returns void language plpgsql set search_path = '' as $$
declare cfg jsonb := (select data from app.settings); s app.stock; c int; begin
  update app.items i set off = false, ran_out = false from app.stock k where k.id = i.stock and i.ran_out and coalesce(k.amount, 1) > 0;
  if not (cfg->>'auto')::bool or not (cfg->'team'->>'stock')::bool then return; end if;
  update app.items i set off = true, ran_out = true from app.stock k where k.id = i.stock and k.amount = 0 and not i.off;
  for s in select * from app.stock k where k.start > 0 and k.amount <= k.low and not exists (select 1 from app.supplies where stock = k.id and arrived is null) loop
    c := s.start * s.cost;
    if c > 0 and c <= (cfg->'rules'->>'supplyMax')::int then insert into app.supplies(id, stock, qty, cost) values (gen_random_uuid(), s.id, s.start, c);
    else insert into app.asks(id, kind, title, why, data) values ('supply:' || s.id || ':' || (now() at time zone 'Europe/London')::date, 'supply', 'Buy more ' || lower(s.name), s.amount || ' portions are left. This puts ' || s.start || ' more on the buying list.', jsonb_build_object('stock', s.id, 'qty', s.start, 'cost', c)) on conflict do nothing; end if;
  end loop; end $$;

create function public.hello() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('member', exists (select 1 from app.members where user_id = auth.uid()), 'fresh', not exists (select 1 from app.members)) $$;

-- Once only: the first signed-in person with the setup code becomes the owner, with the menu taken from the website
create function public.setup(code text, name text, pin text, start jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i jsonb; begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  perform 1 from app.clock for update;
  if exists (select 1 from app.members) then raise exception 'The system has already been set up.'; end if;
  if not exists (select 1 from app.setup where code_hash = extensions.crypt(upper(trim(code)), code_hash)) then raise exception 'That setup code is not right.'; end if;
  if pin !~ '^\d{4,6}$' then raise exception 'Use 4 to 6 digits for the PIN.'; end if;
  insert into app.members(user_id) values (auth.uid());
  insert into app.settings(data) values (start->'settings');
  insert into app.staff(id, name, role, pin) values (gen_random_uuid(), trim(setup.name), 'manager', extensions.crypt(pin, extensions.gen_salt('bf')));
  insert into app.stock(id, name, low, start) select x->>'id', x->>'name', (x->>'low')::int, (x->>'start')::int from jsonb_array_elements(start->'stock') x;
  for i in select * from jsonb_array_elements(start->'items') loop perform app.save_item(i); end loop;
  insert into app.tables(id, seats, x, y) select (x->>'id')::int, (x->>'seats')::int, (x->>'x')::int, (x->>'y')::int from jsonb_array_elements(start->'tables') x;
  delete from app.setup where true;
  return '{"ok":true}'; end $$;

create function public.unlock(pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s app.staff; t uuid; begin
  perform app.member();
  delete from app.tries where at < now() - interval '5 minutes';
  if (select count(*) from app.tries) >= 10 then return jsonb_build_object('error', 'Too many wrong PINs. Wait five minutes.'); end if;
  select * into s from app.staff st where st.active and st.pin = extensions.crypt(unlock.pin, st.pin) limit 1;
  if s.id is null then insert into app.tries default values; return jsonb_build_object('error', 'That PIN is not right.'); end if;
  delete from app.desk where at < now() - interval '16 hours';
  insert into app.desk(staff_id) values (s.id) returning token into t;
  return jsonb_build_object('token', t, 'id', s.id, 'name', s.name, 'role', s.role); end $$;
create function public.lock_desk(k uuid) returns void language sql security definer set search_path = '' as $$ delete from app.desk where token = k and exists (select 1 from app.members where user_id = auth.uid()) $$;

create function public.sync(k uuid, since bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.staff := app.who(k); boss bool := me.role = 'manager'; r bigint := (select rev from app.clock); today date := ((now() at time zone 'Europe/London') - interval '4 hours')::date;
begin
  if since > r then since := 0; end if;
  if since = r then return jsonb_build_object('rev', r, 'now', extract(epoch from now()) * 1000); end if;
  return jsonb_build_object('rev', r, 'now', extract(epoch from now()) * 1000, 'full', since = 0, 'me', jsonb_build_object('id', me.id, 'name', me.name, 'role', me.role),
    'settings', (select data from app.settings where rev > since),
    'staff', (select jsonb_agg(to_jsonb(s) - 'pin' - 'rev' - case when boss then '' else 'rate' end) from app.staff s where rev > since),
    'stock', (select jsonb_agg(to_jsonb(s) - 'rev') from app.stock s where rev > since),
    'items', (select jsonb_agg(to_jsonb(s) - 'rev') from app.items s where rev > since),
    'tables', (select jsonb_agg(to_jsonb(s) - 'rev') from app.tables s where rev > since),
    'bookings', (select jsonb_agg(to_jsonb(s) - 'rev') from app.bookings s where rev > since and day >= today - 1),
    'sittings', (select jsonb_agg(to_jsonb(s) - 'rev') from app.sittings s where rev > since and (closed is null or closed > now() - interval '18 hours')),
    'orders', (select jsonb_agg(to_jsonb(s) - 'rev') from app.orders s where rev > since and (closed is null or closed > now() - interval '18 hours')),
    'payments', (select jsonb_agg(to_jsonb(p) - 'rev') from app.payments p left join app.sittings s on s.id = p.sitting left join app.orders o on o.id = p.order_id
       where p.rev > since and ((s.id is not null and s.closed is null) or (o.id is not null and o.closed is null) or (boss and p.at > now() - interval '18 hours') or p.by_staff = me.id and p.at > now() - interval '10 minutes')),
    'shifts', (select jsonb_agg(to_jsonb(s) - 'rev') from app.shifts s where rev > since and (stop is null or (boss or staff_id = me.id) and start > now() - interval '8 days')),
    'rota', (select jsonb_agg(to_jsonb(s) - 'rev') from app.rota s where rev > since and day >= today - 7),
    'asks', (select jsonb_agg(to_jsonb(s) - 'rev') from app.asks s where rev > since and (state = 'open' or done_at > now() - interval '7 days') and (boss or by_staff = me.id)),
    'messages', (select jsonb_agg(to_jsonb(s) - 'rev') from app.messages s where rev > since and me.role in ('manager','floor') and (state <> 'answered' or at > now() - interval '14 days')),
    'people', (select jsonb_agg(to_jsonb(s) - 'rev' || jsonb_build_object('id', phone)) from app.people s where rev > since and me.role in ('manager','floor')),
    'supplies', (select jsonb_agg(to_jsonb(s) - 'rev') from app.supplies s where rev > since and (arrived is null or arrived > now() - interval '14 days')),
    'ops', (select jsonb_agg(to_jsonb(s) - 'rev' - 'uid' || jsonb_build_object('id', uid)) from app.ops s where rev > since and boss and at > now() - interval '18 hours' and kind not in ('strike','clock'))); end $$;

-- Every change goes through here. uid makes a repeated send harmless; the clock row makes changes happen one at a time.
create function public.act(k uuid, uid uuid, kind text, a jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me app.staff := app.who(k); boss bool := me.role = 'manager'; cfg jsonb; s app.sittings; o app.orders; p app.payments; b app.bookings; it app.items; st app.staff;
  l jsonb; ln jsonb; pt text; parts jsonb; names text[]; q int; price int; n int; t int[]; out jsonb := '[]'; cook bool := false; auto bool; rl jsonb; q1 app.asks; via text := coalesce(a->>'_via', ''); held bool := false;
  aid uuid := case when a->>'id' ~ '^[0-9a-f-]{36}$' then (a->>'id')::uuid end;
begin
  update app.clock set rev = rev + 1;
  if exists (select 1 from app.ops where ops.uid = act.uid) then return '{"ok":true}'; end if;
  a := a - '_via';
  insert into app.ops(uid, staff, kind, a, via) values (act.uid, me.id, act.kind, a - 'pin', left(via, 20));
  select data into cfg from app.settings; rl := cfg->'rules'; auto := (cfg->>'auto')::bool;
  if kind in ('void','disc','item','tables','settings','staff','rota','shift','stockline','answer','supply') and not boss then raise exception 'Ask a manager to do this.'; end if;
  if a ? 'sitting' and a->>'sitting' is not null then select * into s from app.sittings where id = (a->>'sitting')::uuid; if s.id is null then raise exception 'That table has already been cleared.'; end if; end if;
  if a ? 'order' and a->>'order' is not null then select * into o from app.orders where id = (a->>'order')::uuid; if o.id is null then raise exception 'That order no longer exists.'; end if; end if;

  if kind in ('seat', 'move') then
    t := array(select distinct jsonb_array_elements_text(a->'tables')::int order by 1);
    if cardinality(t) = 0 or (select count(*) from app.tables where id = any(t) and not gone) <> cardinality(t) then raise exception 'Choose a table.'; end if;
    select x into n from app.sittings g, unnest(g.tables) x where g.closed is null and g.id is distinct from s.id and x = any(t) limit 1;
    if n is not null then raise exception 'Table % is already taken.', n; end if;
    if kind = 'move' then if s.closed is not null then raise exception 'That table has already been cleared.'; end if; update app.sittings set tables = t where id = s.id;
    else
      if a->>'booking' is not null then
        update app.bookings set state = 'seated' where id = (a->>'booking')::uuid and state = 'booked';
        if not found then raise exception 'That booking has already been seated or cancelled.'; end if;
      end if;
      insert into app.sittings(id, tables, party, name, booking) values (aid, t, (a->>'party')::int, coalesce(nullif(trim(a->>'name'), ''), 'Walk-in'), (a->>'booking')::uuid);
    end if;
  elsif kind = 'leave' then
    if exists (select 1 from app.orders where sitting = s.id and status <> 'cancelled') then raise exception 'This table has an order. Take the payment, or ask a manager to remove the dishes.'; end if;
    update app.sittings set closed = now() where id = s.id;
    if a->>'unseat' = 'true' then update app.bookings set state = 'booked' where id = s.booking; end if;
  elsif kind = 'order' then
    if a->>'type' = 'table' and (s.id is null or s.closed is not null) then raise exception 'That table has already been cleared.'; end if;
    if a->>'type' <> 'table' and (trim(coalesce(a->>'name', '')) = '' or trim(coalesce(a->>'phone', '')) = '') then raise exception 'Add a name and phone number.'; end if;
    if a->>'type' = 'delivery' and trim(coalesce(a->>'addr', '')) = '' then raise exception 'Add the delivery address.'; end if;
    if jsonb_array_length(a->'lines') not between 1 and 100 then raise exception 'Add a dish first.'; end if;
    for ln in select * from jsonb_array_elements(a->'lines') loop
      q := (ln->>'q')::int; if q not between 1 and 99 then raise exception 'Check the quantities.'; end if;
      parts := coalesce(ln->'parts', '[]'); names := '{}';
      if ln->>'id' = 'set' then
        price := (cfg->'setMeal'->>'price')::int; n := 0;
        if jsonb_array_length(parts) <> 3 then raise exception 'Choose a starter, a main and a side for the set meal.'; end if;
        for pt in select jsonb_array_elements_text(parts) loop
          n := n + 1; select * into it from app.items where id = pt and not hidden;
          if it.id is null then raise exception 'A set meal dish is no longer on the menu.'; end if;
          if it.off then raise exception '% is sold out.', it.name; end if;
          names := names || it.name;
          if n = 2 and (it.name || ' ' || it.descr) ~* 'lamb|king prawn|fish' then price := price + (cfg->'setMeal'->>'extra')::int; end if;
        end loop;
        out := out || jsonb_build_object('k', ln->>'k', 'id', 'set', 'n', 'Set meal', 'p', price, 'q', q, 'note', left(coalesce(ln->>'note', ''), 80), 'parts', parts, 'names', to_jsonb(names || 'Pulao Rice'::text), 'off', false, 'kit', true);
        cook := true;
      else
        select * into it from app.items where id = ln->>'id' and not hidden;
        if it.id is null then raise exception 'One of those dishes is no longer on the menu.'; end if;
        if it.off then raise exception '% is sold out.', it.name; end if;
        out := out || jsonb_build_object('k', ln->>'k', 'id', it.id, 'n', it.name, 'p', it.price, 'q', q, 'note', left(coalesce(ln->>'note', ''), 80), 'off', false, 'kit', it.kitchen);
        cook := cook or it.kitchen;
      end if;
    end loop;
    if a->>'type' = 'delivery' and app.total(out) < (cfg->'delivery'->>'min')::int then raise exception 'That is below the smallest delivery order.'; end if;
    held := a->>'type' <> 'table' and not boss and auto and (cfg->'team'->>'orders')::bool and app.total(out) > (rl->>'orderMax')::int;
    perform app.put_stock(out, -1); perform app.watch_stock();
    insert into app.orders(id, type, sitting, name, phone, addr, src, allergy, due, status, lines, off_pct, off_min, fee, by_staff)
    values (aid, a->>'type', s.id, left(trim(coalesce(a->>'name', '')), 40), left(trim(coalesce(a->>'phone', '')), 30), left(trim(coalesce(a->>'addr', '')), 160), case when a->>'type' = 'table' then 'Dining room' else left(coalesce(nullif(trim(a->>'src'), ''), 'Phone'), 20) end, left(trim(coalesce(a->>'allergy', '')), 80), (a->>'due')::timestamptz, case when held then 'held' when cook then 'cooking' else 'done' end, out,
      case when a->>'type' = 'collection' then (cfg->'collection'->>'pct')::int else 0 end, coalesce((cfg->'collection'->>'min')::int, 0), case when a->>'type' = 'delivery' then (cfg->'delivery'->>'fee')::int else 0 end, me.id);
    if held then insert into app.asks(id, kind, title, why, data, by_staff) values ('order:' || aid, 'order', 'A large order for ' || trim(a->>'name'), 'It comes to £' || to_char(app.total(out) / 100.0, 'FM99990.00') || '. The kitchen has not been told yet.', jsonb_build_object('order', aid), me.id); end if;
  elsif kind = 'status' then
    if o.status in ('cancelled', 'held') or a->>'to' not in ('cooking','ready','done') then raise exception 'That order was cancelled or still needs an OK.'; end if;
    update app.orders set status = a->>'to', closed = case when type <> 'table' and a->>'to' = 'done' and app.owed_order(o) <= 0 then now() when type <> 'table' then null else closed end where id = o.id;
  elsif kind = 'strike' then
    update app.orders set lines = (select jsonb_agg(case when x->>'k' = a->>'k' then x || jsonb_build_object('off', (a->>'off')::bool) else x end order by i) from jsonb_array_elements(o.lines) with ordinality y(x, i)) where id = o.id;
  elsif kind in ('void', 'unsend') then
    if o.closed is not null or o.status = 'cancelled' then raise exception 'That order is already closed.'; end if;
    if kind = 'unsend' then
      if o.at < now() - interval '3 minutes' then raise exception 'It is too late to take this order back. Ask a manager to remove the dishes.'; end if;
      l := '[]';
    else l := coalesce((select jsonb_agg(case when x->>'k' = a->>'k' then x || jsonb_build_object('q', (x->>'q')::int - 1) else x end order by i) from jsonb_array_elements(o.lines) with ordinality y(x, i) where not (x->>'k' = a->>'k' and (x->>'q')::int <= 1)), '[]'); end if;
    perform app.put_stock(o.lines, 1); perform app.put_stock(l, -1); perform app.watch_stock();
    if l = '[]' then update app.orders set status = 'cancelled', closed = now() where id = o.id; else update app.orders set lines = l where id = o.id; end if;
    select * into o from app.orders where id = o.id;
    if o.sitting is not null then select * into s from app.sittings where id = o.sitting; end if;
    if (o.sitting is null and app.owed_order(o) < 0) or (o.sitting is not null and app.owed_sitting(s) < 0) then raise exception 'More has been paid than would be left. Refund the payment first.'; end if;
  elsif kind = 'disc' then
    if coalesce(s.closed, o.closed) is not null or o.sitting is not null or (s.id is null and o.id is null) then raise exception 'This has already been paid.'; end if;
    if s.id is not null then update app.sittings set disc = (a->>'pct')::int where id = s.id and closed is null returning * into s; n := app.owed_sitting(s);
    else update app.orders set disc = (a->>'pct')::int where id = o.id and closed is null returning * into o; n := app.owed_order(o); end if;
    if n < 0 then raise exception 'More has already been paid than that would leave.'; end if;
  elsif kind = 'pay' then
    if s.id is null and o.id is null or o.sitting is not null or o.status = 'held' then raise exception 'Choose what is being paid.'; end if;
    if coalesce(s.closed, o.closed) is not null then raise exception 'This has already been paid.'; end if;
    n := case when s.id is not null then app.owed_sitting(s) else app.owed_order(o) end;
    if (a->>'amt')::int > n or (a->>'amt')::int < 0 or ((a->>'amt')::int = 0 and n > 0) then raise exception 'Only % is left to pay.', '£' || to_char(n / 100.0, 'FM99990.00'); end if;
    if n > 0 then insert into app.payments(id, sitting, order_id, type, how, amt, by_staff) values (aid, s.id, o.id, case when s.id is not null then 'table' else o.type end, a->>'how', (a->>'amt')::int, me.id); end if;
    if n = (a->>'amt')::int then
      if s.id is not null then update app.sittings set closed = now() where id = s.id; update app.orders set closed = now(), status = 'done' where sitting = s.id and status <> 'cancelled';
      elsif o.status = 'done' then update app.orders set closed = now() where id = o.id; end if;
    end if;
  elsif kind = 'unpay' then
    select * into p from app.payments where id = aid and not undone and refund_of is null;
    if p.id is null or p.at < now() - interval '10 minutes' or exists (select 1 from app.payments where refund_of = p.id and not undone) then raise exception 'This payment can no longer be undone. A manager can refund it.'; end if;
    if p.sitting is not null then
      select * into s from app.sittings where id = p.sitting;
      if s.closed is not null and exists (select 1 from app.sittings g where g.closed is null and g.tables && s.tables) then raise exception 'The table has new guests, so this cannot be undone. A manager can refund it.'; end if;
      update app.sittings set closed = null where id = s.id; update app.orders set closed = null where sitting = s.id and status <> 'cancelled';
    else update app.orders set closed = null where id = p.order_id; end if;
    update app.payments set undone = true where id = p.id;
  elsif kind = 'refund' then
    if not boss and (a->>'amt')::int > (rl->>'refundMax')::int then raise exception 'A manager needs to OK this refund.'; end if;
    select * into p from app.payments where id = (a->>'payment')::uuid and not undone and amt > 0;
    if p.id is null then raise exception 'That payment was not found.'; end if;
    n := p.amt + coalesce((select sum(amt) from app.payments where refund_of = p.id and not undone), 0)::int;
    if (a->>'amt')::int not between 1 and n then raise exception 'You can refund up to %.', '£' || to_char(n / 100.0, 'FM99990.00'); end if;
    insert into app.payments(id, sitting, order_id, type, how, amt, refund_of, by_staff) values (aid, p.sitting, p.order_id, p.type, p.how, -(a->>'amt')::int, p.id, me.id);
  elsif kind = 'book' then
    held := not boss and auto and (cfg->'team'->>'tables')::bool and (a->>'party')::int > (rl->>'partyMax')::int;
    insert into app.bookings(id, state, day, time, name, phone, party, note) values (aid, case when held then 'asked' else 'booked' end, (a->>'day')::date, (a->>'time')::int, left(trim(a->>'name'), 40), left(trim(coalesce(a->>'phone', '')), 30), (a->>'party')::int, left(trim(coalesce(a->>'note', '')), 120))
    on conflict (id) do update set day = excluded.day, time = excluded.time, name = excluded.name, phone = excluded.phone, party = excluded.party, note = excluded.note, state = case when excluded.state = 'asked' then 'asked' else app.bookings.state end;
    if held then insert into app.asks(id, kind, title, why, data, by_staff) values ('party:' || aid, 'party', 'A table for ' || (a->>'party') || ', ' || trim(a->>'name'), to_char((a->>'day')::date, 'FMDay FMDD FMMonth') || ' at ' || to_char(time '00:00' + (a->>'time')::int * interval '1 minute', 'FMHH12:MI am') || '. ' || coalesce(a->>'note', ''), jsonb_build_object('booking', aid), me.id)
      on conflict (id) do update set title = excluded.title, why = excluded.why, state = 'open'; end if;
  elsif kind = 'bookstate' then
    if not boss and exists (select 1 from app.bookings where id = aid and state = 'asked') and a->>'state' <> 'cancelled' then raise exception 'A manager needs to OK this booking.'; end if;
    update app.asks set state = 'no', done_by = me.id, done_at = now() where id = 'party:' || aid and state = 'open' and a->>'state' = 'cancelled';
    update app.bookings set state = a->>'state' where id = aid;
  elsif kind = 'soldout' then update app.items set off = (a->>'off')::bool, ran_out = false where id = a->>'id';
  elsif kind = 'count' then update app.stock set amount = (a->>'amount')::int where id = a->>'id'; perform app.watch_stock();
  elsif kind = 'stockline' then insert into app.stock(id, name, low, start, cost) values (a->>'id', trim(a->>'name'), (a->>'low')::int, coalesce((a->>'start')::int, 0), coalesce((a->>'cost')::int, 0)) on conflict (id) do update set name = excluded.name, low = excluded.low, start = excluded.start, cost = excluded.cost;
  elsif kind = 'item' then perform app.save_item(a);
  elsif kind = 'tables' then
    select x into n from app.sittings g, unnest(g.tables) x where g.closed is null and x not in (select (e->>'id')::int from jsonb_array_elements(a->'list') e) limit 1;
    if n is not null then raise exception 'Table % has guests, so it cannot be removed yet.', n; end if;
    update app.tables set gone = true where not gone and id not in (select (e->>'id')::int from jsonb_array_elements(a->'list') e);
    insert into app.tables(id, seats, x, y) select (e->>'id')::int, (e->>'seats')::int, (e->>'x')::int, (e->>'y')::int from jsonb_array_elements(a->'list') e
    on conflict (id) do update set seats = excluded.seats, x = excluded.x, y = excluded.y, gone = false;
  elsif kind = 'settings' then update app.settings set data = data || a;
  elsif kind = 'staff' then
    if a->>'pin' <> '' then
      if a->>'pin' !~ '^\d{4,6}$' then raise exception 'Use 4 to 6 digits for the PIN.'; end if;
      if exists (select 1 from app.staff x where x.active and x.id <> aid and x.pin = extensions.crypt(a->>'pin', x.pin)) then raise exception 'Choose a different PIN.'; end if;
    end if;
    select * into st from app.staff where id = aid;
    if st.id is null and coalesce(a->>'pin', '') = '' then raise exception 'Give them a PIN.'; end if;
    insert into app.staff(id, name, role, pin, rate, active) values (aid, trim(a->>'name'), a->>'role', case when a->>'pin' <> '' then extensions.crypt(a->>'pin', extensions.gen_salt('bf')) else st.pin end, coalesce((a->>'rate')::int, 0), coalesce((a->>'active')::bool, true))
    on conflict (id) do update set name = excluded.name, role = excluded.role, pin = excluded.pin, rate = excluded.rate, active = excluded.active;
    if not exists (select 1 from app.staff where active and role = 'manager') then raise exception 'There must be at least one manager.'; end if;
    if a->>'active' = 'false' or a->>'pin' <> '' then delete from app.desk where staff_id = aid and token <> k; end if;
  elsif kind = 'clock' then
    if (a->>'on')::bool then insert into app.shifts(id, staff_id) values (aid, me.id) on conflict do nothing;
    else update app.shifts set stop = now() where staff_id = me.id and stop is null; end if;
  elsif kind = 'shift' then update app.shifts set start = (a->>'start')::timestamptz, stop = (a->>'stop')::timestamptz where id = aid;
  elsif kind = 'rota' then insert into app.rota(id, staff_id, day, shift) values ((a->>'staff') || (a->>'day'), (a->>'staff')::uuid, (a->>'day')::date, a->>'shift') on conflict (id) do update set shift = excluded.shift;
  elsif kind = 'ask' then
    if a->>'kind' = 'refund' then
      if not exists (select 1 from app.payments where id = (a->'data'->>'payment')::uuid and not undone and amt >= (a->'data'->>'amt')::int) or (a->'data'->>'amt')::int < 1 then raise exception 'That payment was not found.'; end if;
    elsif a->>'kind' = 'timeoff' then a := jsonb_set(a, '{data,staff}', to_jsonb(me.id)); perform (a->'data'->>'day')::date;
    else raise exception 'Unknown request.'; end if;
    insert into app.asks(id, kind, title, why, data, by_staff) values (a->>'id', a->>'kind', left(a->>'title', 120), left(coalesce(a->>'why', ''), 300), a->'data', me.id);
  elsif kind = 'answer' then
    select * into q1 from app.asks where id = a->>'id';
    if q1.id is null then -- a suggestion worked out on screen: remember the answer so that it does not come back
      insert into app.asks(id, kind, title, why, state, done_by, done_at) values (a->>'id', coalesce(a->>'kind', 'idea'), left(coalesce(a->>'title', ''), 120), left(coalesce(a->>'why', ''), 300), case when (a->>'ok')::bool then 'yes' else 'no' end, me.id, now());
    else
      if q1.state <> 'open' then raise exception 'That has already been answered.'; end if;
      update app.asks set state = case when (a->>'ok')::bool then 'yes' else 'no' end, done_by = me.id, done_at = now() where id = q1.id;
      if q1.kind = 'party' then update app.bookings set state = case when (a->>'ok')::bool then 'booked' else 'cancelled' end where id = (q1.data->>'booking')::uuid and state = 'asked';
      elsif q1.kind = 'order' then
        select * into o from app.orders where id = (q1.data->>'order')::uuid and status = 'held';
        if (a->>'ok')::bool then update app.orders set status = 'cooking', at = now() where id = o.id;
        elsif o.id is not null then perform app.put_stock(o.lines, 1); perform app.watch_stock(); update app.orders set status = 'cancelled', closed = now() where id = o.id; end if;
      elsif (a->>'ok')::bool and q1.kind = 'refund' then perform public.act(k, gen_random_uuid(), 'refund', jsonb_build_object('id', gen_random_uuid(), 'payment', q1.data->>'payment', 'amt', (q1.data->>'amt')::int));
      elsif (a->>'ok')::bool and q1.kind = 'supply' then insert into app.supplies(id, stock, qty, cost, by_staff) values (gen_random_uuid(), q1.data->>'stock', (q1.data->>'qty')::int, (q1.data->>'cost')::int, me.id);
      elsif (a->>'ok')::bool and q1.kind = 'timeoff' then insert into app.rota(id, staff_id, day, shift) values ((q1.data->>'staff') || (q1.data->>'day'), (q1.data->>'staff')::uuid, (q1.data->>'day')::date, 'Off') on conflict (id) do update set shift = 'Off'; end if;
    end if;
  elsif kind = 'supply' then insert into app.supplies(id, stock, qty, cost, by_staff) values (aid, a->>'stock', (a->>'qty')::int, coalesce((a->>'cost')::int, 0), me.id);
  elsif kind = 'arrive' then
    update app.supplies set arrived = now() where id = aid and arrived is null returning stock, qty into pt, q;
    if pt is null then raise exception 'That delivery has already been counted in.'; end if;
    update app.stock set amount = coalesce(amount, 0) + q where id = pt; perform app.watch_stock();
  elsif kind = 'message' then
    if me.role not in ('manager','floor') then raise exception 'Ask a manager to do this.'; end if;
    insert into app.messages(id, via, name, contact, text, stars, reply, state, by_staff) values (aid, left(a->>'via', 20), left(trim(a->>'name'), 60), left(trim(coalesce(a->>'contact', '')), 120), left(trim(a->>'text'), 2000), (a->>'stars')::int, left(coalesce(a->>'reply', ''), 2000), coalesce(a->>'state', 'new'), me.id)
    on conflict (id) do update set name = excluded.name, contact = excluded.contact, text = excluded.text, stars = excluded.stars, reply = excluded.reply, state = excluded.state;
  elsif kind = 'person' then
    if me.role not in ('manager','floor') then raise exception 'Ask a manager to do this.'; end if;
    insert into app.people(phone, name, note) values (regexp_replace(a->>'phone', '\D', '', 'g'), left(trim(coalesce(a->>'name', '')), 40), left(trim(coalesce(a->>'note', '')), 300)) on conflict (phone) do update set name = excluded.name, note = excluded.note;
  else raise exception 'Unknown change.'; end if;
  return '{"ok":true}'; end $$;

create function public.report(k uuid, d1 date, d2 date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.staff := app.who(k); t1 timestamptz := (d1 + time '04:00') at time zone 'Europe/London'; t2 timestamptz := (d2 + 1 + time '04:00') at time zone 'Europe/London';
begin
  if me.role <> 'manager' then raise exception 'Ask a manager to do this.'; end if;
  if d2 - d1 > 92 then raise exception 'Choose three months or less.'; end if;
  return jsonb_build_object(
    'payments', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'type', p.type, 'how', p.how, 'amt', p.amt, 'at', p.at, 'refund_of', p.refund_of, 'who', coalesce(o.name, 'Table ' || array_to_string(s.tables, ' + ')), 'by', st.name) order by p.at desc)
      from app.payments p left join app.orders o on o.id = p.order_id left join app.sittings s on s.id = p.sitting left join app.staff st on st.id = p.by_staff where p.at >= t1 and p.at < t2 and not p.undone), '[]'),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'at', at, 'src', src, 'name', case when type = 'table' then (select 'Table ' || array_to_string(z.tables, ' + ') from app.sittings z where z.id = sitting) else name end, 'phone', phone, 'total', case when type = 'table' then app.total(lines) else app.owed_order(o) + coalesce((select sum(amt) from app.payments where order_id = o.id and not undone), 0)::int end, 'lines', (select jsonb_agg(jsonb_build_array(x->>'n', (x->>'q')::int)) from jsonb_array_elements(lines) x)) order by at) from app.orders o where at >= t1 and at < t2 and status <> 'cancelled'), '[]'),
    'bookings', coalesce((select jsonb_agg(to_jsonb(s) - 'rev' order by day, time) from app.bookings s where day between d1 and d2), '[]'),
    'guests', (select coalesce(sum(party), 0) from app.sittings s where at >= t1 and at < t2 and exists (select 1 from app.orders where sitting = s.id and status <> 'cancelled')),
    'shifts', coalesce((select jsonb_agg(to_jsonb(s) - 'rev') from app.shifts s where start >= t1 and start < t2), '[]')); end $$;

create function public.customer(k uuid, tel text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.staff := app.who(k); d text := regexp_replace(tel, '\D', '', 'g'); begin
  if length(d) < 10 then return null; end if;
  return (select jsonb_build_object('name', o.name, 'allergy', o.allergy, 'addr', coalesce(nullif(o.addr, ''), (select addr from app.orders z where regexp_replace(z.phone, '\D', '', 'g') = d and addr <> '' order by at desc limit 1), ''), 'n', count(*) over ())
    from app.orders o where regexp_replace(o.phone, '\D', '', 'g') = d and status <> 'cancelled' order by at desc limit 1); end $$;

-- Everyone who has ordered or booked with a phone number, newest first
create function public.customers(k uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.staff := app.who(k); begin
  if me.role not in ('manager','floor') then raise exception 'Ask a manager to do this.'; end if;
  return coalesce((select jsonb_agg(x order by x.last desc) from (
    with v as (
      select regexp_replace(o.phone, '\D', '', 'g') d, o.name, o.at, o.lines, coalesce((select sum(amt) from app.payments where order_id = o.id and not undone), 0)::int amt from app.orders o where o.type <> 'table' and o.status <> 'cancelled'
      union all select regexp_replace(b.phone, '\D', '', 'g'), b.name, s.at, (select jsonb_agg(l) from app.orders z, jsonb_array_elements(z.lines) l where z.sitting = s.id and z.status <> 'cancelled'), coalesce((select sum(amt) from app.payments where sitting = s.id and not undone), 0)::int from app.sittings s join app.bookings b on b.id = s.booking)
    select v.d phone, (array_agg(v.name order by v.at desc))[1] as name, count(*)::int visits, sum(v.amt)::int spent, max(v.at) as last,
      (select l->>'n' from v w, jsonb_array_elements(coalesce(w.lines, '[]')) l where w.d = v.d group by 1 order by bool_or(exists(select 1 from app.items i where i.id = l->>'id' and i.cat = 'Rice, Nan & Sides')), sum((l->>'q')::int) desc, 1 limit 1) likes
    from v where length(v.d) >= 10 group by v.d limit 5000) x), '[]'); end $$;

-- The assistant's server asks this before it spends anything: managers only, and a daily ceiling
create function public.assist_check(k uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me app.staff := app.who(k); begin
  if me.role <> 'manager' then raise exception 'Only a manager can use the assistant.'; end if;
  delete from app.uses where at < now() - interval '1 day';
  if (select count(*) from app.uses) >= 400 then raise exception 'The assistant has reached its limit for today.'; end if;
  insert into app.uses default values; return jsonb_build_object('name', me.name); end $$;

revoke all on all functions in schema app from public, anon, authenticated;
revoke all on function public.hello(), public.setup(text, text, text, jsonb), public.unlock(text), public.lock_desk(uuid), public.sync(uuid, bigint), public.act(uuid, uuid, text, jsonb), public.report(uuid, date, date), public.customer(uuid, text), public.customers(uuid), public.assist_check(uuid) from public, anon;
grant execute on function public.hello(), public.setup(text, text, text, jsonb), public.unlock(text), public.lock_desk(uuid), public.sync(uuid, bigint), public.act(uuid, uuid, text, jsonb), public.report(uuid, date, date), public.customer(uuid, text), public.customers(uuid), public.assist_check(uuid) to authenticated;
