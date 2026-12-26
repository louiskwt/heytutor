-- Private bookmarks and one view per listing per browser session.

alter table public.cases
  add column view_count integer not null default 0;

alter table public.cases
  add constraint cases_view_count_nonnegative check (view_count >= 0);

create table public.bookmarks (
  user_id bigint not null references public.users (id) on delete cascade,
  case_id bigint not null references public.cases (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, case_id)
);

create index bookmarks_case_id_idx on public.bookmarks (case_id);

create table public.case_views (
  case_id bigint not null references public.cases (id) on delete cascade,
  session_key text not null,
  created_at timestamptz not null default now(),
  primary key (case_id, session_key),
  constraint case_views_session_key_length check (char_length(session_key) between 8 and 128)
);

alter table public.bookmarks enable row level security;
alter table public.bookmarks force row level security;
alter table public.case_views enable row level security;
alter table public.case_views force row level security;

revoke all on table public.bookmarks from public, anon, authenticated;
revoke all on table public.case_views from public, anon, authenticated;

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
      'viewCount', p_case.view_count,
      'createdAt', p_case.created_at,
      'hiddenReason', case when p_include_owner then p_case.hidden_reason else null end
    )
  );
end;
$$;

create or replace function public.save_bookmark(p_number text)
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

  insert into public.bookmarks (user_id, case_id)
  values (actor.id, target.id)
  on conflict do nothing;

  return jsonb_build_object('number', private.case_number(target.kind, target.id), 'saved', true);
end;
$$;

create or replace function public.remove_bookmark(p_number text)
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
  if target.id is not null then
    delete from public.bookmarks
    where user_id = actor.id and case_id = target.id;
  end if;
  return jsonb_build_object('number', upper(btrim(p_number)), 'saved', false);
end;
$$;

create or replace function public.list_my_bookmarks()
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
    select c.*
    from public.bookmarks b
    join public.cases c on c.id = b.case_id
    where b.user_id = actor.id
    order by b.created_at desc
  loop
    result := result || jsonb_build_array(
      jsonb_build_object(
        'number', private.case_number(item.kind, item.id),
        'available', item.status = 'open',
        'case', case when item.status = 'open' then private.case_json(item, false) else null end
      )
    );
  end loop;
  return result;
end;
$$;

create or replace function public.record_case_view(
  p_number text,
  p_session_key text,
  p_viewer_auth_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  parsed record;
  target public.cases;
  viewer public.users;
  inserted integer := 0;
begin
  if p_session_key is null or char_length(btrim(p_session_key)) < 8 then
    raise exception 'invalid_session' using errcode = 'P0001';
  end if;

  select * into parsed from private.parse_case_number(p_number);
  select * into target from public.cases where id = parsed.id and kind = parsed.kind;
  if target.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;

  if p_viewer_auth_id is not null then
    select * into viewer from public.users where auth_user_id = p_viewer_auth_id;
    if viewer.id is not null and viewer.id = target.owner_id then
      return jsonb_build_object(
        'number', private.case_number(target.kind, target.id),
        'viewCount', target.view_count,
        'counted', false
      );
    end if;
  end if;

  if target.status <> 'open' then
    return jsonb_build_object(
      'number', private.case_number(target.kind, target.id),
      'viewCount', target.view_count,
      'counted', false
    );
  end if;

  insert into public.case_views (case_id, session_key)
  values (target.id, btrim(p_session_key))
  on conflict do nothing;
  get diagnostics inserted = row_count;

  if inserted = 1 then
    update public.cases
    set view_count = view_count + 1
    where id = target.id
    returning * into target;
  end if;

  return jsonb_build_object(
    'number', private.case_number(target.kind, target.id),
    'viewCount', target.view_count,
    'counted', inserted = 1
  );
end;
$$;

revoke all on function public.save_bookmark(text) from public, anon;
revoke all on function public.remove_bookmark(text) from public, anon;
revoke all on function public.list_my_bookmarks() from public, anon;
revoke all on function public.record_case_view(text, text, uuid) from public, anon, authenticated;

grant execute on function public.save_bookmark(text) to authenticated;
grant execute on function public.remove_bookmark(text) to authenticated;
grant execute on function public.list_my_bookmarks() to authenticated;
grant execute on function public.record_case_view(text, text, uuid) to service_role;
