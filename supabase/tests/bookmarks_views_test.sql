begin;
select plan(12);

create or replace function pg_temp.create_auth_user(p_email text)
returns uuid
language plpgsql
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', new_id, 'authenticated', 'authenticated',
    p_email, crypt('password123', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', ''
  );
  return new_id;
end;
$$;

create or replace function pg_temp.authenticate(p_uid uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', p_uid::text, 'role', 'authenticated')::text,
    true
  );
  execute 'set local role authenticated';
end;
$$;

create or replace function pg_temp.as_anon()
returns void
language plpgsql
as $$
begin
  execute 'set local role anon';
end;
$$;

create or replace function pg_temp.student_payload()
returns jsonb
language sql
as $$
  select '{
    "kind":"student","gender":"女","grade":"中四","subjects":[{"subject":"數學"}],
    "feeMin":200,"feeMax":250,"modes":["上門 1 對 1"],"areas":["沙田"],
    "detailLocation":"沙田第一城","lessonsPerWeek":2,"minutesPerLesson":90,
    "languages":["粵語"],
    "selfIntro":"數學一直係弱項，尤其係函數同三角。希望導師可以耐心講解步驟。"
  }'::jsonb;
$$;

select has_table('public', 'bookmarks', 'bookmarks table exists');
select has_table('public', 'case_views', 'case_views table exists');

select pg_temp.create_auth_user('owner-views@example.com') as owner_uid \gset
select pg_temp.create_auth_user('saver@example.com') as saver_uid \gset

create temp table listing_ids (student_number text, owner_uid uuid);
grant all on table listing_ids to authenticated, anon, service_role;

select pg_temp.authenticate(:'owner_uid'::uuid);
select public.create_case(pg_temp.student_payload());
insert into listing_ids (student_number, owner_uid)
select (public.list_my_cases() -> 0) ->> 'number', :'owner_uid'::uuid;

select pg_temp.as_anon();
select throws_ok(
  $$ select public.save_bookmark((select student_number from listing_ids)) $$,
  '42501',
  null,
  'anon cannot save bookmarks'
);

select pg_temp.authenticate(:'saver_uid'::uuid);
select lives_ok(
  $$ select public.save_bookmark((select student_number from listing_ids)) $$,
  'signed-in user can save a bookmark'
);

select lives_ok(
  $$ select public.save_bookmark((select student_number from listing_ids)) $$,
  'saving the same bookmark twice is idempotent'
);

select is(
  jsonb_array_length(public.list_my_bookmarks()),
  1,
  'bookmark list is private to the saver'
);

select pg_temp.authenticate(:'owner_uid'::uuid);
select is(
  jsonb_array_length(public.list_my_bookmarks()),
  0,
  'another user cannot see someone else''s bookmarks'
);

reset role;
select is(
  (public.record_case_view(
    (select student_number from listing_ids),
    'session-aaaa',
    null
  ) ->> 'viewCount')::int,
  1,
  'first session view increments the count'
);

select is(
  (public.record_case_view(
    (select student_number from listing_ids),
    'session-aaaa',
    null
  ) ->> 'viewCount')::int,
  1,
  'repeated views in one session count once'
);

select is(
  (public.record_case_view(
    (select student_number from listing_ids),
    'session-bbbb',
    (select owner_uid from listing_ids)
  ) ->> 'counted')::boolean,
  false,
  'owner visits do not count'
);

select pg_temp.authenticate(:'owner_uid'::uuid);
select public.hide_case((select student_number from listing_ids));
reset role;
select is(
  (public.record_case_view(
    (select student_number from listing_ids),
    'session-cccc',
    null
  ) ->> 'counted')::boolean,
  false,
  'hidden listings do not increment views'
);

select pg_temp.authenticate(:'saver_uid'::uuid);
select is(
  (public.list_my_bookmarks() -> 0) ->> 'available',
  'false',
  'saved listings that are no longer public stay bookmarked as unavailable'
);

select * from finish();
rollback;
