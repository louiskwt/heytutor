-- Tutor photos: JPEG, PNG or WebP up to 2 MB, owner-only writes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_public_read
  on storage.objects
  for select
  to public
  using (bucket_id = 'avatars');

create policy avatars_owner_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy avatars_owner_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy avatars_owner_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.set_my_tutor_photo(p_path text)
returns public.users
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  cleaned text := nullif(btrim(coalesce(p_path, '')), '');
begin
  actor := private.require_actor();
  if cleaned is not null and cleaned not like actor.auth_user_id::text || '/%' then
    raise exception 'invalid_photo_path' using errcode = 'P0001';
  end if;

  update public.users
  set tutor_photo_path = cleaned, last_active_at = now()
  where id = actor.id
  returning * into actor;

  return actor;
end;
$$;

revoke all on function public.set_my_tutor_photo(text) from public, anon;
grant execute on function public.set_my_tutor_photo(text) to authenticated;
