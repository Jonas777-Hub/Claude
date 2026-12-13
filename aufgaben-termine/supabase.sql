-- Aufgaben-Termine – Datenbank für Supabase (gemeinsamer Stand + Live-Updates)
-- Einmal komplett in Supabase → SQL Editor einfügen und auf "Run" klicken.
-- Läuft im selben Projekt wie "Drei am Tag"; alle Tabellen beginnen mit at_.

-- Familien mit Einladungscode
create table if not exists public.at_families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

-- Wer (welches Konto) gehört zu welcher Familie
create table if not exists public.at_family_users (
  family_id uuid not null references public.at_families on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 30),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

-- Alle Einträge: Personen, Termine, Aufgaben, Erledigungen, Belohnungen
create table if not exists public.at_items (
  family_id uuid not null references public.at_families on delete cascade,
  kind text not null check (kind in ('member', 'event', 'task', 'done', 'reward', 'redeemed')),
  id text not null check (char_length(id) between 1 and 40),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 100000),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (family_id, kind, id)
);
create index if not exists at_items_family_idx on public.at_items (family_id, created_at);

-- Ist der angemeldete Nutzer in dieser Familie?
create or replace function public.at_is_member(f uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from at_family_users where family_id = f and user_id = auth.uid());
$$;

-- Zeitstempel und Absender setzt immer die Datenbank
create or replace function public.at_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; end if;
  return new;
end $$;
drop trigger if exists at_items_touch on public.at_items;
create trigger at_items_touch before insert or update on public.at_items for each row execute function public.at_touch();

-- Familie gründen (der Gründer ist sofort Mitglied)
create or replace function public.at_create_family(p_name text, p_user_name text) returns public.at_families
language plpgsql security definer set search_path = public as $$
declare
  f at_families;
  c text;
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from at_families where code = c);
  end loop;
  insert into at_families (name, code, created_by) values (left(trim(p_name), 40), c, auth.uid()) returning * into f;
  insert into at_family_users (family_id, user_id, name) values (f.id, auth.uid(), left(coalesce(p_user_name, ''), 30));
  return f;
end $$;

-- Mit Code beitreten
create or replace function public.at_join_family(p_code text, p_user_name text) returns public.at_families
language plpgsql security definer set search_path = public as $$
declare f at_families;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  select * into f from at_families where code = upper(trim(p_code));
  if f.id is null then raise exception 'CODE_NOT_FOUND'; end if;
  insert into at_family_users (family_id, user_id, name) values (f.id, auth.uid(), left(coalesce(p_user_name, ''), 30))
    on conflict (family_id, user_id) do update set name = excluded.name;
  return f;
end $$;

-- Regeln: nur Mitglieder sehen und ändern die Daten ihrer Familie
alter table public.at_families enable row level security;
alter table public.at_family_users enable row level security;
alter table public.at_items enable row level security;

drop policy if exists at_families_read on public.at_families;
create policy at_families_read on public.at_families for select using (public.at_is_member(id));
drop policy if exists at_families_rename on public.at_families;
create policy at_families_rename on public.at_families for update using (public.at_is_member(id)) with check (public.at_is_member(id));

drop policy if exists at_fu_read on public.at_family_users;
create policy at_fu_read on public.at_family_users for select using (public.at_is_member(family_id));
drop policy if exists at_fu_leave on public.at_family_users;
create policy at_fu_leave on public.at_family_users for delete using (user_id = auth.uid());
drop policy if exists at_fu_rename on public.at_family_users;
create policy at_fu_rename on public.at_family_users for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists at_items_read on public.at_items;
create policy at_items_read on public.at_items for select using (public.at_is_member(family_id));
drop policy if exists at_items_insert on public.at_items;
create policy at_items_insert on public.at_items for insert with check (public.at_is_member(family_id));
drop policy if exists at_items_update on public.at_items;
create policy at_items_update on public.at_items for update using (public.at_is_member(family_id)) with check (public.at_is_member(family_id));
drop policy if exists at_items_delete on public.at_items;
create policy at_items_delete on public.at_items for delete using (public.at_is_member(family_id));

grant select, insert, update, delete on public.at_items to authenticated;
grant select, update, delete on public.at_family_users to authenticated;
grant select, update on public.at_families to authenticated;
grant execute on function public.at_create_family(text, text) to authenticated;
grant execute on function public.at_join_family(text, text) to authenticated;
grant execute on function public.at_is_member(uuid) to authenticated;

-- Live-Updates: Änderungen sofort an alle Geräte der Familie schicken
do $$ begin
  alter publication supabase_realtime add table public.at_items;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.at_family_users;
exception when duplicate_object then null;
end $$;

-- ============================================================
-- Push-Benachrichtigungen (auch wenn die App geschlossen ist)
-- ============================================================

-- Welche Geräte bekommen Push, und für welche Personen der Familie
create table if not exists public.at_push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  family_id uuid not null references public.at_families on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  member_ids text[] not null default '{}',
  tz text not null default 'Europe/Berlin',
  updated_at timestamptz not null default now()
);

-- Schon verschickte Erinnerungen (damit jede nur einmal kommt)
create table if not exists public.at_push_sent (
  sub_id uuid not null references public.at_push_subs on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (sub_id, key)
);

-- Schlüssel für Push und den Zeitplan (nur der Server liest sie)
create table if not exists public.at_push_config (key text primary key, value text not null);
insert into public.at_push_config (key, value) values ('cron_secret', gen_random_uuid()::text) on conflict (key) do nothing;

alter table public.at_push_subs enable row level security;
alter table public.at_push_sent enable row level security;
alter table public.at_push_config enable row level security;
drop policy if exists at_push_subs_own on public.at_push_subs;
create policy at_push_subs_own on public.at_push_subs for select using (user_id = auth.uid());

-- Gerät anmelden oder aktualisieren (z. B. wenn „Dieses Gerät gehört“ geändert wird)
create or replace function public.at_save_push_sub(p_family uuid, p_endpoint text, p_p256dh text, p_auth text, p_member_ids text[], p_tz text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if not at_is_member(p_family) then raise exception 'NOT_MEMBER'; end if;
  insert into at_push_subs (user_id, family_id, endpoint, p256dh, auth, member_ids, tz)
  values (auth.uid(), p_family, p_endpoint, p_p256dh, p_auth, coalesce(p_member_ids, '{}'), coalesce(nullif(p_tz, ''), 'Europe/Berlin'))
  on conflict (endpoint) do update set user_id = excluded.user_id, family_id = excluded.family_id, p256dh = excluded.p256dh,
    auth = excluded.auth, member_ids = excluded.member_ids, tz = excluded.tz, updated_at = now();
end $$;

create or replace function public.at_delete_push_sub(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from at_push_subs where endpoint = p_endpoint and user_id = auth.uid();
$$;

grant execute on function public.at_save_push_sub(uuid, text, text, text, text[], text) to authenticated;
grant execute on function public.at_delete_push_sub(text) to authenticated;
revoke all on public.at_push_sent, public.at_push_config from anon, authenticated;

-- Jede Minute die Funktion "at-remind" aufrufen; sie verschickt fällige Erinnerungen
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin perform cron.unschedule('at-remind'); exception when others then null; end $$;
select cron.schedule('at-remind', '* * * * *', $cron$
  select net.http_post(
    url := 'https://xcvqqpazwheyzqwazufn.supabase.co/functions/v1/at-remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.at_push_config where key = 'cron_secret')),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 20000
  );
$cron$);
