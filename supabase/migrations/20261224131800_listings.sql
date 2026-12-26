-- Listings for students and tutors. Web ids start at 1000, sharing one sequence.

create table public.cases (
  id bigint generated always as identity (start with 1000) primary key,
  owner_id bigint references public.users (id),
  kind text not null,
  gender text not null,
  grade text,
  teach_grade_min text,
  teach_grade_max text,
  education text,
  fee_min integer not null,
  fee_max integer not null,
  modes text[] not null,
  areas text[] not null,
  detail_location text not null,
  lessons_per_week integer not null,
  minutes_per_lesson integer not null,
  start_within_days integer,
  languages text[] not null default '{}',
  no_video boolean not null default false,
  free_trial boolean not null default false,
  remarks text,
  self_intro text not null,
  tutor_name text,
  exam_results text,
  availability jsonb,
  status text not null default 'open',
  hidden_reason text,
  hidden_note text,
  channel_id text,
  message_id integer,
  inactivity_prompted_at timestamptz,
  is_seed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cases_kind check (kind in ('student', 'tutor')),
  constraint cases_status check (status in ('open', 'hidden', 'matched', 'closed', 'removed')),
  constraint cases_gender check (gender in ('男', '女')),
  constraint cases_fee check (fee_min > 0 and fee_max >= fee_min),
  constraint cases_lessons check (lessons_per_week > 0),
  constraint cases_minutes check (minutes_per_lesson > 0),
  constraint cases_detail_length check (char_length(detail_location) between 1 and 80),
  constraint cases_remarks_length check (remarks is null or char_length(remarks) <= 200),
  constraint cases_self_intro_length check (char_length(self_intro) between 20 and 500),
  constraint cases_tutor_name_length check (tutor_name is null or char_length(tutor_name) between 1 and 32),
  constraint cases_exam_results_length check (exam_results is null or char_length(exam_results) <= 120),
  constraint cases_hidden_reason check (
    hidden_reason is null or hidden_reason in ('owner', 'inactive', 'admin')
  ),
  constraint cases_kind_fields check (
    (
      kind = 'student'
      and grade is not null
      and education is null
      and teach_grade_min is null
      and teach_grade_max is null
      and tutor_name is null
    )
    or (
      kind = 'tutor'
      and grade is null
      and education is not null
      and teach_grade_min is not null
      and teach_grade_max is not null
      and tutor_name is not null
    )
  )
);

create unique index uq_one_active_tutor_case
  on public.cases (owner_id)
  where kind = 'tutor' and status = 'open' and owner_id is not null;

create index cases_owner_id_idx on public.cases (owner_id);
create index cases_kind_status_idx on public.cases (kind, status);

create table public.case_subjects (
  id bigint generated always as identity primary key,
  case_id bigint not null references public.cases (id) on delete cascade,
  subject text not null,
  note text,
  position integer not null,
  constraint case_subjects_note_length check (note is null or char_length(note) <= 32),
  constraint uq_case_subject_position unique (case_id, position)
);

create index case_subjects_case_id_idx on public.case_subjects (case_id);

alter table public.cases enable row level security;
alter table public.cases force row level security;
alter table public.case_subjects enable row level security;
alter table public.case_subjects force row level security;

revoke all on table public.cases from public, anon, authenticated;
revoke all on table public.case_subjects from public, anon, authenticated;

create or replace function private.case_number(p_kind text, p_id bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_kind = 'tutor' then 'T' else 'S' end || p_id::text;
$$;

create or replace function private.parse_case_number(p_number text)
returns table (kind text, id bigint)
language plpgsql
immutable
set search_path = ''
as $$
declare
  cleaned text := upper(btrim(coalesce(p_number, '')));
begin
  if cleaned ~ '^S[0-9]+$' then
    kind := 'student';
    id := substr(cleaned, 2)::bigint;
    return next;
  elsif cleaned ~ '^T[0-9]+$' then
    kind := 'tutor';
    id := substr(cleaned, 2)::bigint;
    return next;
  end if;
end;
$$;

create or replace function private.contains_contact(p_text text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_text, '') ~* '(@[A-Za-z0-9_]{4,})|(https?://)|(www\.)|(t\.me/)|(\+?\d[\d\s-]{6,}\d)';
$$;

create or replace function private.grade_index(p_grade text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select array_position(
    array['小一','小二','小三','小四','小五','小六','中一','中二','中三','中四','中五','中六','大學'],
    p_grade
  );
$$;

create or replace function private.json_text(p_payload jsonb, p_camel text, p_snake text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(coalesce(p_payload ->> p_camel, p_payload ->> p_snake, '')), '');
$$;

create or replace function private.json_int(p_payload jsonb, p_camel text, p_snake text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_payload ->> p_camel, p_payload ->> p_snake)::integer;
$$;

create or replace function private.json_bool(p_payload jsonb, p_camel text, p_snake text, p_default boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce((p_payload ->> p_camel)::boolean, (p_payload ->> p_snake)::boolean, p_default);
$$;

create or replace function private.json_array(p_payload jsonb, p_camel text, p_snake text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_payload -> p_camel, p_payload -> p_snake, '[]'::jsonb);
$$;

create or replace function private.text_array(p_json jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array(select jsonb_array_elements_text(p_json)), '{}');
$$;

create or replace function private.validate_availability(p_availability jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  flexible boolean;
  days jsonb;
  item jsonb;
  day_name text;
  start_time text;
  end_time text;
  seen text[] := '{}';
begin
  if p_availability is null or p_availability = 'null'::jsonb then
    return null;
  end if;
  if jsonb_typeof(p_availability) <> 'object' then
    raise exception 'invalid_availability' using errcode = 'P0001';
  end if;

  flexible := coalesce((p_availability ->> 'flexible')::boolean, false);
  days := coalesce(p_availability -> 'days', '[]'::jsonb);
  if jsonb_typeof(days) <> 'array' then
    raise exception 'invalid_availability' using errcode = 'P0001';
  end if;
  if flexible and jsonb_array_length(days) > 0 then
    raise exception 'invalid_availability' using errcode = 'P0001';
  end if;

  for item in select value from jsonb_array_elements(days)
  loop
    day_name := item ->> 'day';
    if day_name is null or day_name not in ('星期一','星期二','星期三','星期四','星期五','星期六','星期日') then
      raise exception 'invalid_availability' using errcode = 'P0001';
    end if;
    if day_name = any(seen) then
      raise exception 'invalid_availability' using errcode = 'P0001';
    end if;
    seen := seen || day_name;
    start_time := nullif(item ->> 'start', '');
    end_time := nullif(item ->> 'end', '');
    if (start_time is null) <> (end_time is null) then
      raise exception 'invalid_availability' using errcode = 'P0001';
    end if;
    if start_time is not null then
      if start_time !~ '^([01]\d|2[0-3]):[0-5]\d$' or end_time !~ '^([01]\d|2[0-3]):[0-5]\d$' then
        raise exception 'invalid_availability' using errcode = 'P0001';
      end if;
      if start_time >= end_time then
        raise exception 'invalid_availability' using errcode = 'P0001';
      end if;
    end if;
  end loop;

  return jsonb_build_object('flexible', flexible, 'days', days);
end;
$$;

create or replace function private.validate_case_payload(p_payload jsonb, p_kind text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  subjects jsonb;
  item jsonb;
  modes text[];
  areas text[];
  languages text[];
  detail text;
  remarks text;
  intro text;
  exam text;
  tutor_name text;
  fee_min integer;
  fee_max integer;
  grade text;
  education text;
  teach_min text;
  teach_max text;
begin
  if p_kind not in ('student', 'tutor') then
    raise exception 'invalid_kind' using errcode = 'P0001';
  end if;
  if private.json_text(p_payload, 'gender', 'gender') not in ('男', '女') then
    raise exception 'invalid_gender' using errcode = 'P0001';
  end if;

  subjects := private.json_array(p_payload, 'subjects', 'subjects');
  if jsonb_typeof(subjects) <> 'array' or jsonb_array_length(subjects) = 0 then
    raise exception 'no_subjects' using errcode = 'P0001';
  end if;
  for item in select value from jsonb_array_elements(subjects)
  loop
    if (item ->> 'subject') not in (
      '中文','英文','數學','常識','公民與社會發展','物理','化學','生物','經濟','企會財',
      '地理','歷史','中史','資訊及通訊科技','普通話','IELTS','TOEFL','SAT','IGCSE/A-Level','其他'
    ) then
      raise exception 'invalid_subject' using errcode = 'P0001';
    end if;
    if item ? 'note' and char_length(coalesce(item ->> 'note', '')) > 32 then
      raise exception 'invalid_subject' using errcode = 'P0001';
    end if;
  end loop;

  fee_min := private.json_int(p_payload, 'feeMin', 'fee_min');
  fee_max := private.json_int(p_payload, 'feeMax', 'fee_max');
  if fee_min is null or fee_max is null or fee_min <= 0 or fee_max <= 0 or fee_min > fee_max then
    raise exception 'invalid_fee' using errcode = 'P0001';
  end if;

  modes := private.text_array(private.json_array(p_payload, 'modes', 'modes'));
  if coalesce(array_length(modes, 1), 0) = 0
     or exists (
       select 1 from unnest(modes) as mode
       where mode not in ('上門 1 對 1', '私人小組補習班', '視像', '上門小組')
     )
     or coalesce(array_length(modes, 1), 0) <> (select count(distinct mode) from unnest(modes) as mode)
  then
    raise exception 'invalid_mode' using errcode = 'P0001';
  end if;

  areas := private.text_array(private.json_array(p_payload, 'areas', 'areas'));
  if coalesce(array_length(areas, 1), 0) = 0
     or exists (
       select 1 from unnest(areas) as area
       where area not in (
         '中西區','灣仔','東區','南區','油尖旺','深水埗','九龍城','黃大仙','觀塘',
         '葵青','荃灣','屯門','元朗','北區','大埔','沙田','西貢','離島'
       )
     )
     or coalesce(array_length(areas, 1), 0) <> (select count(distinct area) from unnest(areas) as area)
  then
    raise exception 'invalid_area' using errcode = 'P0001';
  end if;

  if private.json_int(p_payload, 'lessonsPerWeek', 'lessons_per_week') is null
     or private.json_int(p_payload, 'lessonsPerWeek', 'lessons_per_week') <= 0
     or private.json_int(p_payload, 'minutesPerLesson', 'minutes_per_lesson') is null
     or private.json_int(p_payload, 'minutesPerLesson', 'minutes_per_lesson') <= 0
  then
    raise exception 'invalid_schedule' using errcode = 'P0001';
  end if;

  languages := private.text_array(private.json_array(p_payload, 'languages', 'languages'));
  if exists (
    select 1 from unnest(languages) as language
    where language not in ('粵語', '普通話', '英語')
  ) then
    raise exception 'invalid_language' using errcode = 'P0001';
  end if;

  detail := private.json_text(p_payload, 'detailLocation', 'detail_location');
  if detail is null then
    raise exception 'detail_required' using errcode = 'P0001';
  end if;
  if char_length(detail) > 80 then
    raise exception 'detail_required' using errcode = 'P0001';
  end if;
  if private.contains_contact(detail) then
    raise exception 'contact_in_text' using errcode = 'P0001';
  end if;

  remarks := private.json_text(p_payload, 'remarks', 'remarks');
  if remarks is not null and char_length(remarks) > 200 then
    raise exception 'remarks_too_long' using errcode = 'P0001';
  end if;
  if remarks is not null and private.contains_contact(remarks) then
    raise exception 'contact_in_text' using errcode = 'P0001';
  end if;

  intro := private.json_text(p_payload, 'selfIntro', 'self_intro');
  if intro is null or char_length(intro) < 20 or char_length(intro) > 500 then
    raise exception 'invalid_intro' using errcode = 'P0001';
  end if;
  if private.contains_contact(intro) then
    raise exception 'contact_in_text' using errcode = 'P0001';
  end if;

  if private.json_int(p_payload, 'startWithinDays', 'start_within_days') is not null
     and private.json_int(p_payload, 'startWithinDays', 'start_within_days') <= 0 then
    raise exception 'invalid_start' using errcode = 'P0001';
  end if;

  perform private.validate_availability(coalesce(p_payload -> 'availability', 'null'::jsonb));

  if p_kind = 'student' then
    grade := private.json_text(p_payload, 'grade', 'grade');
    if private.grade_index(grade) is null then
      raise exception 'invalid_grade' using errcode = 'P0001';
    end if;
    if private.json_text(p_payload, 'education', 'education') is not null
       or private.json_text(p_payload, 'teachGradeMin', 'teach_grade_min') is not null
       or private.json_text(p_payload, 'teachGradeMax', 'teach_grade_max') is not null then
      raise exception 'invalid_student_fields' using errcode = 'P0001';
    end if;
  else
    education := private.json_text(p_payload, 'education', 'education');
    teach_min := private.json_text(p_payload, 'teachGradeMin', 'teach_grade_min');
    teach_max := private.json_text(p_payload, 'teachGradeMax', 'teach_grade_max');
    tutor_name := private.json_text(p_payload, 'tutorName', 'tutor_name');
    exam := private.json_text(p_payload, 'examResults', 'exam_results');
    if education not in ('中學畢業', '大學在讀', '大學畢業生', '碩士', '博士', '全職導師') then
      raise exception 'invalid_education' using errcode = 'P0001';
    end if;
    if private.grade_index(teach_min) is null or private.grade_index(teach_max) is null then
      raise exception 'invalid_teach_grade' using errcode = 'P0001';
    end if;
    if private.grade_index(teach_min) > private.grade_index(teach_max) then
      raise exception 'teach_grade_reversed' using errcode = 'P0001';
    end if;
    if private.json_text(p_payload, 'grade', 'grade') is not null then
      raise exception 'invalid_tutor_fields' using errcode = 'P0001';
    end if;
    if tutor_name is null or char_length(tutor_name) > 32 then
      raise exception 'invalid_tutor_name' using errcode = 'P0001';
    end if;
    if exam is not null and (char_length(exam) > 120 or private.contains_contact(exam)) then
      raise exception 'contact_in_text' using errcode = 'P0001';
    end if;
  end if;
end;
$$;

create or replace function private.replace_subjects(p_case_id bigint, p_subjects jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  idx integer := 0;
begin
  delete from public.case_subjects where case_id = p_case_id;
  for item in select value from jsonb_array_elements(p_subjects)
  loop
    insert into public.case_subjects (case_id, subject, note, position)
    values (
      p_case_id,
      item ->> 'subject',
      nullif(btrim(coalesce(item ->> 'note', '')), ''),
      idx
    );
    idx := idx + 1;
  end loop;
end;
$$;

create or replace function private.case_json(p_case public.cases, p_include_owner boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  subjects jsonb;
  photo text;
begin
  select coalesce(
    jsonb_agg(
      jsonb_strip_nulls(jsonb_build_object('subject', s.subject, 'note', s.note))
      order by s.position
    ),
    '[]'::jsonb
  )
  into subjects
  from public.case_subjects s
  where s.case_id = p_case.id;

  if p_case.kind = 'tutor' then
    select u.tutor_photo_path into photo
    from public.users u
    where u.id = p_case.owner_id;
  end if;

  return jsonb_strip_nulls(
    jsonb_build_object(
      'id', p_case.id,
      'number', private.case_number(p_case.kind, p_case.id),
      'kind', p_case.kind,
      'status', p_case.status,
      'gender', p_case.gender,
      'subjects', subjects,
      'feeMin', p_case.fee_min,
      'feeMax', p_case.fee_max,
      'modes', to_jsonb(p_case.modes),
      'areas', to_jsonb(p_case.areas),
      'detailLocation', p_case.detail_location,
      'lessonsPerWeek', p_case.lessons_per_week,
      'minutesPerLesson', p_case.minutes_per_lesson,
      'availability', p_case.availability,
      'languages', to_jsonb(p_case.languages),
      'startWithinDays', p_case.start_within_days,
      'remarks', p_case.remarks,
      'grade', p_case.grade,
      'education', p_case.education,
      'teachGradeMin', p_case.teach_grade_min,
      'teachGradeMax', p_case.teach_grade_max,
      'noVideo', p_case.no_video,
      'freeTrial', p_case.free_trial,
      'selfIntro', p_case.self_intro,
      'tutorName', p_case.tutor_name,
      'tutorPhoto', photo,
      'examResults', p_case.exam_results,
      'createdAt', p_case.created_at,
      'hiddenReason', case when p_include_owner then p_case.hidden_reason else null end
    )
  );
end;
$$;

create or replace function private.require_actor()
returns public.users
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.users;
begin
  actor := private.current_user_row();
  if actor.is_banned then
    raise exception 'banned' using errcode = 'P0001';
  end if;
  return actor;
end;
$$;

create or replace function public.create_case(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  case_kind text;
  created public.cases;
begin
  actor := private.require_actor();
  case_kind := coalesce(p_payload ->> 'kind', '');
  perform private.validate_case_payload(p_payload, case_kind);

  if case_kind = 'tutor' and exists (
    select 1 from public.cases as existing
    where existing.owner_id = actor.id and existing.kind = 'tutor' and existing.status = 'open'
  ) then
    raise exception 'tutor_case_exists' using errcode = 'P0001';
  end if;

  insert into public.cases (
    owner_id, kind, gender, grade, teach_grade_min, teach_grade_max, education,
    fee_min, fee_max, modes, areas, detail_location, lessons_per_week, minutes_per_lesson,
    start_within_days, languages, no_video, free_trial, remarks, self_intro, tutor_name,
    exam_results, availability, status
  ) values (
    actor.id,
    case_kind,
    private.json_text(p_payload, 'gender', 'gender'),
    case when case_kind = 'student' then private.json_text(p_payload, 'grade', 'grade') end,
    case when case_kind = 'tutor' then private.json_text(p_payload, 'teachGradeMin', 'teach_grade_min') end,
    case when case_kind = 'tutor' then private.json_text(p_payload, 'teachGradeMax', 'teach_grade_max') end,
    case when case_kind = 'tutor' then private.json_text(p_payload, 'education', 'education') end,
    private.json_int(p_payload, 'feeMin', 'fee_min'),
    private.json_int(p_payload, 'feeMax', 'fee_max'),
    private.text_array(private.json_array(p_payload, 'modes', 'modes')),
    private.text_array(private.json_array(p_payload, 'areas', 'areas')),
    private.json_text(p_payload, 'detailLocation', 'detail_location'),
    private.json_int(p_payload, 'lessonsPerWeek', 'lessons_per_week'),
    private.json_int(p_payload, 'minutesPerLesson', 'minutes_per_lesson'),
    private.json_int(p_payload, 'startWithinDays', 'start_within_days'),
    private.text_array(private.json_array(p_payload, 'languages', 'languages')),
    private.json_bool(p_payload, 'noVideo', 'no_video', false),
    private.json_bool(p_payload, 'freeTrial', 'free_trial', false),
    private.json_text(p_payload, 'remarks', 'remarks'),
    private.json_text(p_payload, 'selfIntro', 'self_intro'),
    case when case_kind = 'tutor' then private.json_text(p_payload, 'tutorName', 'tutor_name') end,
    case when case_kind = 'tutor' then private.json_text(p_payload, 'examResults', 'exam_results') end,
    private.validate_availability(coalesce(p_payload -> 'availability', 'null'::jsonb)),
    'open'
  )
  returning * into created;

  perform private.replace_subjects(created.id, private.json_array(p_payload, 'subjects', 'subjects'));
  return private.case_json(created, true);
end;
$$;

create or replace function public.edit_case(p_number text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  parsed record;
  target public.cases;
begin
  actor := private.require_actor();
  select * into parsed from private.parse_case_number(p_number);
  if parsed.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;

  select * into target from public.cases where id = parsed.id and kind = parsed.kind;
  if target.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;
  if target.owner_id <> actor.id then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  if target.status not in ('open', 'hidden') then
    raise exception 'case_not_editable' using errcode = 'P0001';
  end if;
  if coalesce(p_payload ->> 'kind', target.kind) <> target.kind then
    raise exception 'kind_locked' using errcode = 'P0001';
  end if;

  perform private.validate_case_payload(p_payload || jsonb_build_object('kind', target.kind), target.kind);

  update public.cases
  set
    gender = private.json_text(p_payload, 'gender', 'gender'),
    grade = case when target.kind = 'student' then private.json_text(p_payload, 'grade', 'grade') end,
    teach_grade_min = case when target.kind = 'tutor' then private.json_text(p_payload, 'teachGradeMin', 'teach_grade_min') end,
    teach_grade_max = case when target.kind = 'tutor' then private.json_text(p_payload, 'teachGradeMax', 'teach_grade_max') end,
    education = case when target.kind = 'tutor' then private.json_text(p_payload, 'education', 'education') end,
    fee_min = private.json_int(p_payload, 'feeMin', 'fee_min'),
    fee_max = private.json_int(p_payload, 'feeMax', 'fee_max'),
    modes = private.text_array(private.json_array(p_payload, 'modes', 'modes')),
    areas = private.text_array(private.json_array(p_payload, 'areas', 'areas')),
    detail_location = private.json_text(p_payload, 'detailLocation', 'detail_location'),
    lessons_per_week = private.json_int(p_payload, 'lessonsPerWeek', 'lessons_per_week'),
    minutes_per_lesson = private.json_int(p_payload, 'minutesPerLesson', 'minutes_per_lesson'),
    start_within_days = private.json_int(p_payload, 'startWithinDays', 'start_within_days'),
    languages = private.text_array(private.json_array(p_payload, 'languages', 'languages')),
    no_video = private.json_bool(p_payload, 'noVideo', 'no_video', false),
    free_trial = private.json_bool(p_payload, 'freeTrial', 'free_trial', false),
    remarks = private.json_text(p_payload, 'remarks', 'remarks'),
    self_intro = private.json_text(p_payload, 'selfIntro', 'self_intro'),
    tutor_name = case when target.kind = 'tutor' then private.json_text(p_payload, 'tutorName', 'tutor_name') end,
    exam_results = case when target.kind = 'tutor' then private.json_text(p_payload, 'examResults', 'exam_results') end,
    availability = private.validate_availability(coalesce(p_payload -> 'availability', 'null'::jsonb)),
    updated_at = now()
  where id = target.id
  returning * into target;

  perform private.replace_subjects(target.id, private.json_array(p_payload, 'subjects', 'subjects'));
  return private.case_json(target, true);
end;
$$;

create or replace function public.hide_case(p_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  parsed record;
  target public.cases;
begin
  actor := private.require_actor();
  select * into parsed from private.parse_case_number(p_number);
  select * into target from public.cases where id = parsed.id and kind = parsed.kind;
  if target.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;
  if target.owner_id <> actor.id then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  if target.status <> 'open' then
    raise exception 'case_not_open' using errcode = 'P0001';
  end if;

  update public.cases
  set status = 'hidden', hidden_reason = 'owner', hidden_note = null, updated_at = now()
  where id = target.id
  returning * into target;

  return private.case_json(target, true);
end;
$$;

create or replace function public.restore_case(p_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  parsed record;
  target public.cases;
begin
  actor := private.require_actor();
  select * into parsed from private.parse_case_number(p_number);
  select * into target from public.cases where id = parsed.id and kind = parsed.kind;
  if target.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;
  if target.status <> 'hidden' then
    raise exception 'case_not_hidden' using errcode = 'P0001';
  end if;
  if target.hidden_reason = 'admin' then
    raise exception 'admin_hidden' using errcode = 'P0001';
  end if;
  if target.owner_id <> actor.id then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  if target.kind = 'tutor' and exists (
    select 1 from public.cases
    where owner_id = actor.id and kind = 'tutor' and status = 'open' and id <> target.id
  ) then
    raise exception 'tutor_case_exists' using errcode = 'P0001';
  end if;

  update public.cases
  set status = 'open', hidden_reason = null, hidden_note = null, inactivity_prompted_at = null, updated_at = now()
  where id = target.id
  returning * into target;

  return private.case_json(target, true);
end;
$$;

create or replace function public.close_case(p_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  parsed record;
  target public.cases;
begin
  actor := private.require_actor();
  select * into parsed from private.parse_case_number(p_number);
  select * into target from public.cases where id = parsed.id and kind = parsed.kind;
  if target.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;
  if target.owner_id <> actor.id then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  if target.status in ('matched', 'closed', 'removed') then
    raise exception 'case_not_open' using errcode = 'P0001';
  end if;

  update public.cases
  set status = 'closed', hidden_reason = null, updated_at = now()
  where id = target.id
  returning * into target;

  return private.case_json(target, true);
end;
$$;

create or replace function public.list_open_cases(p_kind text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb := '[]'::jsonb;
  item public.cases;
begin
  if p_kind not in ('student', 'tutor') then
    raise exception 'invalid_kind' using errcode = 'P0001';
  end if;

  for item in
    select * from public.cases
    where kind = p_kind and status = 'open'
    order by created_at desc, id desc
  loop
    result := result || jsonb_build_array(private.case_json(item, false));
  end loop;
  return result;
end;
$$;

create or replace function public.get_public_case(p_number text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parsed record;
  target public.cases;
begin
  select * into parsed from private.parse_case_number(p_number);
  if parsed.id is null then
    return null;
  end if;
  select * into target from public.cases where id = parsed.id and kind = parsed.kind and status = 'open';
  if target.id is null then
    return null;
  end if;
  return private.case_json(target, false);
end;
$$;

create or replace function public.get_my_case(p_number text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.users;
  parsed record;
  target public.cases;
begin
  actor := private.current_user_row();
  select * into parsed from private.parse_case_number(p_number);
  select * into target from public.cases where id = parsed.id and kind = parsed.kind;
  if target.id is null or target.owner_id <> actor.id or target.status = 'removed' then
    return null;
  end if;
  return private.case_json(target, true);
end;
$$;

create or replace function public.list_my_cases()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.users;
  result jsonb := '[]'::jsonb;
  item public.cases;
begin
  actor := private.current_user_row();
  for item in
    select * from public.cases
    where owner_id = actor.id and status <> 'removed'
    order by id
  loop
    result := result || jsonb_build_array(private.case_json(item, true));
  end loop;
  return result;
end;
$$;

revoke all on function private.case_number(text, bigint) from public, anon, authenticated;
revoke all on function private.parse_case_number(text) from public, anon, authenticated;
revoke all on function private.contains_contact(text) from public, anon, authenticated;
revoke all on function private.grade_index(text) from public, anon, authenticated;
revoke all on function private.json_text(jsonb, text, text) from public, anon, authenticated;
revoke all on function private.json_int(jsonb, text, text) from public, anon, authenticated;
revoke all on function private.json_bool(jsonb, text, text, boolean) from public, anon, authenticated;
revoke all on function private.json_array(jsonb, text, text) from public, anon, authenticated;
revoke all on function private.text_array(jsonb) from public, anon, authenticated;
revoke all on function private.validate_availability(jsonb) from public, anon, authenticated;
revoke all on function private.validate_case_payload(jsonb, text) from public, anon, authenticated;
revoke all on function private.replace_subjects(bigint, jsonb) from public, anon, authenticated;
revoke all on function private.case_json(public.cases, boolean) from public, anon, authenticated;
revoke all on function private.require_actor() from public, anon, authenticated;

revoke all on function public.create_case(jsonb) from public, anon;
revoke all on function public.edit_case(text, jsonb) from public, anon;
revoke all on function public.hide_case(text) from public, anon;
revoke all on function public.restore_case(text) from public, anon;
revoke all on function public.close_case(text) from public, anon;
revoke all on function public.get_my_case(text) from public, anon;
revoke all on function public.list_my_cases() from public, anon;
revoke all on function public.list_open_cases(text) from public;
revoke all on function public.get_public_case(text) from public;

grant execute on function public.create_case(jsonb) to authenticated;
grant execute on function public.edit_case(text, jsonb) to authenticated;
grant execute on function public.hide_case(text) to authenticated;
grant execute on function public.restore_case(text) to authenticated;
grant execute on function public.close_case(text) to authenticated;
grant execute on function public.get_my_case(text) to authenticated;
grant execute on function public.list_my_cases() to authenticated;
grant execute on function public.list_open_cases(text) to anon, authenticated;
grant execute on function public.get_public_case(text) to anon, authenticated;
