begin;
select plan(14);

create or replace function pg_temp.create_auth_user(p_email text)
returns uuid
language plpgsql
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    new_id,
    'authenticated',
    'authenticated',
    p_email,
    crypt('password123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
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

select has_table('public', 'users', 'users table exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.users'::regclass),
  'users has RLS enabled'
);

select pg_temp.create_auth_user('owner@example.com') as owner_uid \gset
select pg_temp.create_auth_user('other@example.com') as other_uid \gset

select is(
  (select count(*)::int from public.users where auth_user_id in (:'owner_uid'::uuid, :'other_uid'::uuid)),
  2,
  'signup trigger creates a profile for each auth user'
);

select ok(
  (select id >= 1000 from public.users where auth_user_id = :'owner_uid'::uuid),
  'new web users start at id 1000'
);

select pg_temp.as_anon();
select throws_ok(
  $$ select * from public.users $$,
  '42501',
  null,
  'anon cannot read users'
);

select pg_temp.authenticate(:'owner_uid'::uuid);
select is(
  (select count(*)::int from public.users),
  1,
  'authenticated users only see their own profile'
);

select throws_ok(
  $$ update public.users set is_banned = true $$,
  '42501',
  null,
  'users cannot update ban status'
);

select throws_ok(
  $$ update public.users set premium_until = now() $$,
  '42501',
  null,
  'users cannot grant themselves premium'
);

select lives_ok(
  $$ select public.update_my_contact('91234567', true, 'wechat_id') $$,
  'owner can save contact details'
);

select is(
  (select phone from public.users where auth_user_id = (select auth.uid())),
  '+85291234567',
  'Hong Kong numbers are stored in E.164'
);

select pg_temp.authenticate(:'other_uid'::uuid);
select is(
  (select phone from public.users),
  null,
  'another user cannot read someone else''s phone'
);

reset role;
update public.users set is_banned = true where auth_user_id = :'owner_uid'::uuid;
select pg_temp.authenticate(:'owner_uid'::uuid);
select throws_ok(
  $$ select public.update_my_contact('91234567', true, null) $$,
  'P0001',
  'banned',
  'banned users cannot update contact details'
);

reset role;
update public.users set is_banned = false where auth_user_id = :'owner_uid'::uuid;
select pg_temp.authenticate(:'owner_uid'::uuid);
select throws_ok(
  $$ select public.update_my_contact('123', true, null) $$,
  'P0001',
  'invalid_phone',
  'invalid phone numbers are rejected'
);

reset role;
select is(
  (select phone from public.users where auth_user_id = :'other_uid'::uuid),
  null,
  'contact details stay on the owner row only'
);

select * from finish();
rollback;
