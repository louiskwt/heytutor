-- Local-only sample listings. Not applied to the hosted project.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-1111-1111-111111111111',
    'authenticated', 'authenticated', 'seed-student@example.local',
    crypt('password123', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-2222-2222-222222222222',
    'authenticated', 'authenticated', 'seed-tutor@example.local',
    crypt('password123', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
    '', '', '', ''
  );

insert into auth.identities (
  id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
) values
  (
    '11111111-1111-1111-1111-111111111111',
    '11111111-1111-1111-1111-111111111111',
    '{"sub":"11111111-1111-1111-1111-111111111111","email":"seed-student@example.local","email_verified":true}'::jsonb,
    'email',
    '11111111-1111-1111-1111-111111111111',
    now(), now(), now()
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    '22222222-2222-2222-2222-222222222222',
    '{"sub":"22222222-2222-2222-2222-222222222222","email":"seed-tutor@example.local","email_verified":true}'::jsonb,
    'email',
    '22222222-2222-2222-2222-222222222222',
    now(), now(), now()
  );

update public.users
set phone = '+85291234567', phone_is_whatsapp = true
where auth_user_id = '11111111-1111-1111-1111-111111111111';

update public.users
set phone = '+85262345678', phone_is_whatsapp = false, wechat = 'seedtutor'
where auth_user_id = '22222222-2222-2222-2222-222222222222';

insert into public.cases (
  owner_id, kind, gender, grade, fee_min, fee_max, modes, areas, detail_location,
  lessons_per_week, minutes_per_lesson, languages, start_within_days, self_intro, is_seed
)
select
  u.id, 'student', '女', '中四', 200, 250, array['上門 1 對 1', '視像'], array['沙田', '大埔'],
  '沙田第一城', 2, 90, array['粵語'], 7,
  '數學一直係弱項，尤其係函數同三角。希望導師可以耐心講解步驟，每星期固定兩堂，慢慢追上校內進度。',
  true
from public.users u
where u.auth_user_id = '11111111-1111-1111-1111-111111111111';

insert into public.case_subjects (case_id, subject, position)
select c.id, subject, position
from public.cases c
cross join (values ('數學', 0), ('物理', 1)) as s(subject, position)
where c.detail_location = '沙田第一城';

insert into public.cases (
  owner_id, kind, gender, tutor_name, education, teach_grade_min, teach_grade_max,
  fee_min, fee_max, modes, areas, detail_location, lessons_per_week, minutes_per_lesson,
  languages, free_trial, exam_results, availability, self_intro, is_seed
)
select
  u.id, 'tutor', '女', '陳嘉怡', '大學畢業生', '中一', '中六',
  280, 320, array['上門 1 對 1'], array['沙田'], '可上門沙田至大埔', 2, 90,
  array['粵語', '英語'], true, 'DSE 英文 5**', '{"flexible": true, "days": []}'::jsonb,
  '本人以循序漸進方式教學，會先找出學生卡關位置，再配以精簡筆記同針對性練習。近年多數學生一至兩個學期內有明顯進步。',
  true
from public.users u
where u.auth_user_id = '22222222-2222-2222-2222-222222222222';

insert into public.case_subjects (case_id, subject, position)
select c.id, subject, position
from public.cases c
cross join (values ('英文', 0), ('IELTS', 1)) as s(subject, position)
where c.tutor_name = '陳嘉怡';
