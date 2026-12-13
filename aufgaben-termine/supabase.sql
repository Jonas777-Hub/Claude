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
