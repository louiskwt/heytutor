begin;
select plan(20);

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
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end;
$$;

create or replace function pg_temp.student_payload()
returns jsonb
language sql
as $$
  select '{
    "kind":"student",
    "gender":"女",
    "grade":"中四",
    "subjects":[{"subject":"數學"}],
    "feeMin":200,
    "feeMax":250,
    "modes":["上門 1 對 1"],
    "areas":["沙田"],
    "detailLocation":"沙田第一城",
    "lessonsPerWeek":2,
    "minutesPerLesson":90,
    "languages":["粵語"],
    "selfIntro":"數學一直係弱項，尤其係函數同三角。希望導師可以耐心講解步驟。"
  }'::jsonb;
$$;

create or replace function pg_temp.tutor_payload()
returns jsonb
language sql
as $$
  select '{
    "kind":"tutor",
    "gender":"女",
    "tutorName":"陳嘉怡",
    "education":"大學畢業生",
    "teachGradeMin":"中一",
    "teachGradeMax":"中六",
    "subjects":[{"subject":"英文"}],
    "feeMin":280,
    "feeMax":320,
    "modes":["視像"],
    "areas":["沙田"],
    "detailLocation":"可視像上課",
    "lessonsPerWeek":2,
    "minutesPerLesson":90,
    "languages":["粵語"],
    "selfIntro":"本人以循序漸進方式教學，會先找出學生卡關位置，再配以精簡筆記。"
  }'::jsonb;
$$;

create temp table listing_ids (student_number text);
grant all on table listing_ids to authenticated, anon;

select has_table('public', 'cases', 'cases table exists');
select has_table('public', 'case_subjects', 'case_subjects table exists');

select pg_temp.create_auth_user('student@example.com') as student_uid \gset
select pg_temp.create_auth_user('tutor@example.com') as tutor_uid \gset
select pg_temp.create_auth_user('other@example.com') as other_uid \gset

select pg_temp.authenticate(:'student_uid'::uuid);
select lives_ok(
  $$ select public.create_case(pg_temp.student_payload()) $$,
  'student can publish a listing'
);

insert into listing_ids (student_number)
select (public.list_my_cases() -> 0) ->> 'number';

select ok(
  ((public.list_my_cases() -> 0) ->> 'id')::bigint >= 1000,
  'listing ids start at 1000'
);

select pg_temp.as_anon();
select ok(
  exists (
    select 1
    from jsonb_array_elements(public.list_open_cases('student')) as item
    where item ->> 'number' = (select student_number from listing_ids)
  ),
  'anon can read open student listings'
);

select ok(
  public.get_public_case((select student_number from listing_ids)) ->> 'selfIntro' is not null,
  'public detail includes the self intro'
);

select ok(
  public.get_public_case((select student_number from listing_ids)) -> 'phone' is null,
  'public detail does not include contact details'
);

select throws_ok(
  $$ select * from public.cases $$,
  '42501',
  null,
  'anon cannot read the cases table directly'
);

select pg_temp.authenticate(:'student_uid'::uuid);
select throws_ok(
  $$ select public.create_case(pg_temp.student_payload() || '{"subjects":[]}'::jsonb) $$,
  'P0001',
  'no_subjects',
  'listings need at least one subject'
);

select throws_ok(
  $$ select public.create_case(pg_temp.student_payload() || '{"detailLocation":"電話91234567"}'::jsonb) $$,
  'P0001',
  'contact_in_text',
  'contact details in listing text are rejected'
);

select pg_temp.authenticate(:'tutor_uid'::uuid);
select lives_ok(
  $$ select public.create_case(pg_temp.tutor_payload()) $$,
  'tutor can publish one open listing'
);

select throws_ok(
  $$ select public.create_case(pg_temp.tutor_payload() || '{"detailLocation":"又一城"}'::jsonb) $$,
  'P0001',
  'tutor_case_exists',
  'a tutor can only have one open listing'
);

select throws_ok(
  $$ select public.create_case(pg_temp.tutor_payload() || '{"teachGradeMin":"中六","teachGradeMax":"中一","detailLocation":"又一城"}'::jsonb) $$,
  'P0001',
  'teach_grade_reversed',
  'reversed teach grades are rejected'
);

select pg_temp.authenticate(:'other_uid'::uuid);
select throws_ok(
  format(
    $$ select public.edit_case(%L, %L::jsonb) $$,
    (select student_number from listing_ids),
    pg_temp.student_payload()::text
  ),
  'P0001',
  'not_owner',
  'edit by a non-owner is rejected'
);

select pg_temp.authenticate(:'student_uid'::uuid);
select lives_ok(
  format(
    $$ select public.hide_case(%L) $$,
    (public.list_my_cases() -> 0) ->> 'number'
  ),
  'owner can hide a listing'
);

select pg_temp.as_anon();
select ok(
  not exists (
    select 1
    from jsonb_array_elements(public.list_open_cases('student')) as item
    where item ->> 'number' = (select student_number from listing_ids)
  ),
  'hidden listings leave the public feed'
);

select pg_temp.authenticate(:'student_uid'::uuid);
select lives_ok(
  format(
    $$ select public.restore_case(%L) $$,
    (public.list_my_cases() -> 0) ->> 'number'
  ),
  'owner can restore a hidden listing'
);

reset role;
update public.cases
set status = 'hidden', hidden_reason = 'admin', hidden_note = '不當內容'
where kind = 'student';
select pg_temp.authenticate(:'student_uid'::uuid);
select throws_ok(
  format(
    $$ select public.restore_case(%L) $$,
    (public.list_my_cases() -> 0) ->> 'number'
  ),
  'P0001',
  'admin_hidden',
  'owner cannot restore an admin-hidden listing'
);

reset role;
update public.users set is_banned = true where auth_user_id = :'other_uid'::uuid;
select pg_temp.authenticate(:'other_uid'::uuid);
select throws_ok(
  $$ select public.create_case(pg_temp.student_payload()) $$,
  'P0001',
  'banned',
  'banned users cannot publish'
);

select pg_temp.authenticate(:'student_uid'::uuid);
select lives_ok(
  format(
    $$ select public.close_case(%L) $$,
    (public.list_my_cases() -> 0) ->> 'number'
  ),
  'owner can close a listing'
);

select * from finish();
rollback;
