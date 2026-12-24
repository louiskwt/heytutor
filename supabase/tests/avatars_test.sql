begin;
select plan(6);

select ok(
  exists (select 1 from storage.buckets where id = 'avatars'),
  'avatars bucket exists'
);
select is(
  (select public from storage.buckets where id = 'avatars'),
  true,
  'avatars bucket is public for tutor listing photos'
);
select is(
  (select file_size_limit from storage.buckets where id = 'avatars'),
  2097152::bigint,
  'avatars are limited to 2 MB'
);
select ok(
  (select allowed_mime_types @> array['image/jpeg', 'image/png', 'image/webp']
     and array_length(allowed_mime_types, 1) = 3
   from storage.buckets where id = 'avatars'),
  'only JPEG, PNG and WebP are allowed'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'avatars_owner_insert'
  ),
  'owners can upload into their own folder'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'avatars_owner_update'
  ),
  'upsert requires an owner update policy'
);

select * from finish();
rollback;
