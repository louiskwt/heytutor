-- Shared schema for the web app. Telegram bot rows can be imported later with
-- ids below 1000; new web rows start at 1000 so case numbers stay unique.

create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to postgres, service_role;

create table public.users (
  id bigint generated always as identity (start with 1000) primary key,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  telegram_id bigint unique,
  username text,
  phone text,
  phone_is_whatsapp boolean,
  wechat text,
  tutor_photo_path text,
  premium_until timestamptz,
  is_banned boolean not null default false,
  last_active_at timestamptz,
  consecutive_misses integer not null default 0,
  created_at timestamptz not null default now(),
  constraint users_phone_format check (
    phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'
  ),
  constraint users_wechat_length check (
    wechat is null or char_length(wechat) <= 64
  ),
  constraint users_contact_pair check (
    phone is not null or phone_is_whatsapp is null
  )
);

create index users_auth_user_id_idx on public.users (auth_user_id);

alter table public.users enable row level security;
alter table public.users force row level security;

revoke all on table public.users from public, anon, authenticated;
grant select on table public.users to authenticated;
grant update (
  phone,
  phone_is_whatsapp,
  wechat,
  tutor_photo_path,
  last_active_at
) on table public.users to authenticated;

create policy users_select_own
  on public.users
  for select
  to authenticated
  using ((select auth.uid()) = auth_user_id);

create policy users_update_own
  on public.users
  for update
  to authenticated
  using ((select auth.uid()) = auth_user_id)
  with check ((select auth.uid()) = auth_user_id);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (auth_user_id, created_at, last_active_at)
  values (new.id, now(), now());
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

create or replace function private.normalize_phone(raw text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  compact text;
  digits text;
begin
  if raw is null or btrim(raw) = '' then
    raise exception 'phone_required' using errcode = 'P0001';
  end if;

  compact := regexp_replace(btrim(raw), '[\s\-()]', '', 'g');

  if compact ~ '^[0-9]{8}$' then
    return '+852' || compact;
  end if;

  if compact ~ '^\+[1-9][0-9]{7,14}$' then
    return compact;
  end if;

  digits := case when compact like '+%' then substr(compact, 2) else compact end;
  if digits ~ '^[1-9][0-9]{7,14}$' then
    return '+' || digits;
  end if;

  raise exception 'invalid_phone' using errcode = 'P0001';
end;
$$;

revoke all on function private.normalize_phone(text) from public, anon, authenticated;

create or replace function private.current_user_row()
returns public.users
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result public.users;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;

  select * into result
  from public.users
  where auth_user_id = (select auth.uid());

  if result.id is null then
    raise exception 'profile_missing' using errcode = 'P0001';
  end if;

  return result;
end;
$$;

revoke all on function private.current_user_row() from public, anon, authenticated;

create or replace function public.update_my_contact(
  p_phone text,
  p_phone_is_whatsapp boolean,
  p_wechat text default null
)
returns public.users
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  normalized text;
  cleaned_wechat text;
begin
  actor := private.current_user_row();
  if actor.is_banned then
    raise exception 'banned' using errcode = 'P0001';
  end if;

  normalized := private.normalize_phone(p_phone);
  if p_phone_is_whatsapp is null then
    raise exception 'whatsapp_required' using errcode = 'P0001';
  end if;

  cleaned_wechat := nullif(btrim(coalesce(p_wechat, '')), '');
  if cleaned_wechat is not null and char_length(cleaned_wechat) > 64 then
    raise exception 'wechat_too_long' using errcode = 'P0001';
  end if;

  update public.users
  set
    phone = normalized,
    phone_is_whatsapp = p_phone_is_whatsapp,
    wechat = cleaned_wechat,
    last_active_at = now()
  where id = actor.id
  returning * into actor;

  return actor;
end;
$$;

revoke all on function public.update_my_contact(text, boolean, text) from public, anon;
grant execute on function public.update_my_contact(text, boolean, text) to authenticated;

create or replace function public.get_my_profile()
returns public.users
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return private.current_user_row();
end;
$$;

revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;
