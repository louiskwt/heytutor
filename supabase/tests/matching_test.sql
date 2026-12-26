begin;
select plan(16);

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

create or replace function pg_temp.student_payload()
returns jsonb language sql as $$
  select '{
    "kind":"student","gender":"女","grade":"中四","subjects":[{"subject":"數學"}],
    "feeMin":200,"feeMax":250,"modes":["上門 1 對 1"],"areas":["沙田"],
    "detailLocation":"沙田第一城","lessonsPerWeek":2,"minutesPerLesson":90,
    "languages":["粵語"],
    "selfIntro":"數學一直係弱項，尤其係函數同三角。希望導師可以耐心講解步驟。"
  }'::jsonb;
$$;

create or replace function pg_temp.tutor_payload()
returns jsonb language sql as $$
  select '{
    "kind":"tutor","gender":"女","tutorName":"陳嘉怡","education":"大學畢業生",
    "teachGradeMin":"中一","teachGradeMax":"中六","subjects":[{"subject":"英文"}],
    "feeMin":280,"feeMax":320,"modes":["視像"],"areas":["沙田"],
    "detailLocation":"可視像上課","lessonsPerWeek":2,"minutesPerLesson":90,
    "languages":["粵語"],
    "selfIntro":"本人以循序漸進方式教學，會先找出學生卡關位置，再配以精簡筆記。"
  }'::jsonb;
$$;

select has_table('public', 'applications', 'applications table exists');
select has_table('public', 'matches', 'matches table exists');

select pg_temp.create_auth_user('student-match@example.com') as student_uid \gset
select pg_temp.create_auth_user('tutor-match@example.com') as tutor_uid \gset
select pg_temp.create_auth_user('other-match@example.com') as other_uid \gset

create temp table match_ids (
  student_number text,
  tutor_number text,
  application_id bigint,
  expire_student_number text
);
grant all on table match_ids to authenticated, anon;

select pg_temp.authenticate(:'student_uid'::uuid);
select public.update_my_contact('91234567', true, null);
select public.create_case(pg_temp.student_payload());
insert into match_ids (student_number)
select (public.list_my_cases() -> 0) ->> 'number';

select pg_temp.authenticate(:'tutor_uid'::uuid);
select public.update_my_contact('62345678', false, 'tutorwx');
select public.create_case(pg_temp.tutor_payload());
update match_ids set tutor_number = (public.list_my_cases() -> 0) ->> 'number';

select lives_ok(
  $$ select public.apply_to_case(
    (select tutor_number from match_ids),
    (select student_number from match_ids)
  ) $$,
  'tutor can apply to a student listing'
);

update match_ids set application_id = ((public.list_my_applications() -> 0) ->> 'id')::bigint;

select throws_ok(
  $$ select public.apply_to_case(
    (select tutor_number from match_ids),
    (select student_number from match_ids)
  ) $$,
  'P0001',
  'already_pending',
  'duplicate pending applications are rejected'
);

select pg_temp.authenticate(:'other_uid'::uuid);
select throws_ok(
  $$ select public.accept_application((select application_id from match_ids)) $$,
  'P0001',
  'wrong_user',
  'a third user cannot accept someone else''s application'
);

select pg_temp.authenticate(:'tutor_uid'::uuid);
select public.withdraw_application((select application_id from match_ids));
select throws_ok(
  $$ select public.apply_to_case(
    (select tutor_number from match_ids),
    (select student_number from match_ids)
  ) $$,
  'P0001',
  'cooldown',
  're-applying inside the 12-hour window is rejected'
);

reset role;
update public.applications
set created_at = now() - interval '12 hours',
    expires_at = now() - interval '1 hour',
    status = 'withdrawn'
where id = (select application_id from match_ids);

select pg_temp.authenticate(:'tutor_uid'::uuid);
select lives_ok(
  $$ select public.apply_to_case(
    (select tutor_number from match_ids),
    (select student_number from match_ids)
  ) $$,
  're-applying after the cooldown succeeds'
);
update match_ids set application_id = (
  select (item ->> 'id')::bigint
  from jsonb_array_elements(public.list_my_applications()) as item
  where item ->> 'status' = 'pending'
  limit 1
);

select pg_temp.authenticate(:'student_uid'::uuid);
select lives_ok(
  $$ select public.accept_application((select application_id from match_ids)) $$,
  'recipient can accept a pending application'
);

select is(
  (public.list_my_cases() -> 0) ->> 'status',
  'matched',
  'accepting marks the student listing as matched'
);

select is(
  jsonb_array_length(public.list_my_matches()),
  1,
  'matched users can see the match'
);

select ok(
  (public.list_my_matches() -> 0) -> 'contact' ->> 'phone' = '+85262345678',
  'matched users can see the counterpart contact'
);

select pg_temp.authenticate(:'other_uid'::uuid);
select is(
  jsonb_array_length(public.list_my_matches()),
  0,
  'a third user cannot see the match or contact details'
);

select throws_ok(
  $$ select public.accept_application((select application_id from match_ids)) $$,
  'P0001',
  'wrong_user',
  'accepting twice by the wrong user still fails'
);

reset role;
select is(
  (select count(*)::int from public.matches where application_id = (select application_id from match_ids)),
  1,
  'one accepted application creates one match'
);

select pg_temp.create_auth_user('expire-student@example.com') as expire_student \gset
select pg_temp.create_auth_user('expire-tutor@example.com') as expire_tutor \gset
select pg_temp.authenticate(:'expire_student'::uuid);
select public.update_my_contact('91230000', true, null);
select public.create_case(pg_temp.student_payload() || '{"detailLocation":"沙田廣場"}'::jsonb);
update match_ids set expire_student_number = (public.list_my_cases() -> 0) ->> 'number';

select pg_temp.authenticate(:'expire_tutor'::uuid);
select public.update_my_contact('61230000', true, null);
select public.create_case(pg_temp.tutor_payload() || '{"detailLocation":"大圍"}'::jsonb);
select public.apply_to_case(
  (public.list_my_cases() -> 0) ->> 'number',
  (select expire_student_number from match_ids)
);

reset role;
update public.applications
set expires_at = now() - interval '1 minute'
where status = 'pending'
  and applicant_user_id = (select id from public.users where auth_user_id = :'expire_tutor'::uuid);

select is(
  private.expire_due_applications(now()),
  1,
  'expiry job marks due applications as missed'
);

select is(
  private.expire_due_applications(now()),
  0,
  'expiry job is idempotent'
);

select * from finish();
rollback;
