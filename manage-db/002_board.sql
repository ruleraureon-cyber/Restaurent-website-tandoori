-- What the kitchen board, waiting list and dish pages need on top of 001_service.sql.
create sequence app.order_no start 401;
alter table app.orders add column no int not null default nextval('app.order_no'), add column driver text not null default '';
alter table app.orders drop constraint orders_status_check, add constraint orders_status_check check (status in ('held','new','cooking','ready','done','cancelled'));
-- Someone waiting for a table is a booking for right now that has not been promised one
alter table app.bookings add column src text not null default '', drop constraint bookings_state_check, add constraint bookings_state_check check (state in ('asked','booked','waiting','seated','cancelled','noshow'));
alter table app.items add column allergens text not null default '' check (length(allergens) < 200), add column photo text not null default '' check (length(photo) < 90000);

create or replace function app.save_item(a jsonb) returns void language sql set search_path = '' as $$
  insert into app.items(id, cat, grp, name, descr, price, cut, stock, kitchen, hidden, popular, sort, allergens, photo)
  values (a->>'id', trim(a->>'cat'), coalesce(a->>'grp', ''), trim(a->>'name'), coalesce(a->>'descr', ''), (a->>'price')::int, coalesce(a->>'cut', ''), nullif(a->>'stock', ''), coalesce((a->>'kitchen')::bool, true), coalesce((a->>'hidden')::bool, false), coalesce((a->>'popular')::bool, false), coalesce((a->>'sort')::int, 9999), coalesce(a->>'allergens', ''), coalesce(a->>'photo', ''))
  on conflict (id) do update set cat = excluded.cat, grp = coalesce(a->>'grp', app.items.grp), name = excluded.name, descr = excluded.descr, price = excluded.price, stock = excluded.stock, kitchen = excluded.kitchen, hidden = excluded.hidden, popular = coalesce((a->>'popular')::bool, app.items.popular),
    allergens = coalesce(a->>'allergens', app.items.allergens), photo = coalesce(a->>'photo', app.items.photo) $$;

-- The change function keeps its text except for the lines below. Each must be found once, or nothing is applied.
do $do$ declare f text := pg_get_functiondef('public.act(uuid, uuid, text, jsonb)'::regprocedure); x text[]; begin
  foreach x slice 1 in array array[
    [$a$act.kind, a - 'pin', left$a$, $a$act.kind, a - 'pin' - 'photo', left$a$],
    [$a$when cook then 'cooking' else 'done'$a$, $a$when cook then 'new' else 'done'$a$],
    [$a$not in ('cooking','ready','done') then$a$, $a$not in ('new','cooking','ready','done') then$a$],
    [$a$set status = 'cooking', at = now() where id = o.id$a$, $a$set status = 'new', at = now() where id = o.id$a$],
    [$a$elsif kind = 'strike' then$a$, $a$elsif kind = 'driver' then update app.orders set driver = left(coalesce(a->>'driver', ''), 40) where id = o.id;
  elsif kind = 'strike' then$a$],
    [$a$where id = (a->>'booking')::uuid and state = 'booked';$a$, $a$where id = (a->>'booking')::uuid and state in ('booked','waiting');$a$],
    [$a$(a->>'party')::int > (rl->>'partyMax')::int;$a$, $a$(a->>'party')::int > (rl->>'partyMax')::int and a->>'state' is distinct from 'waiting';$a$],
    [$a$app.bookings(id, state, day, time, name, phone, party, note) values (aid, case when held then 'asked' else 'booked' end,$a$, $a$app.bookings(id, src, state, day, time, name, phone, party, note) values (aid, case when via <> '' then 'AI' else 'Staff' end, case when held then 'asked' when a->>'state' = 'waiting' then 'waiting' else 'booked' end,$a$],
    [$a$insert into app.shifts(id, staff_id) values (aid, me.id) on conflict do nothing;$a$, $a$insert into app.shifts(id, staff_id) values (aid, case when boss and a ? 'staff' then (a->>'staff')::uuid else me.id end) on conflict do nothing;$a$],
    [$a$where staff_id = me.id and stop is null; end if;$a$, $a$where staff_id = case when boss and a ? 'staff' then (a->>'staff')::uuid else me.id end and stop is null; end if;$a$]
  ] loop
    if (length(f) - length(replace(f, x[1], ''))) <> length(x[1]) then raise exception 'Not found once: %', x[1]; end if;
    f := replace(f, x[1], x[2]);
  end loop;
  execute f;
end $do$;
