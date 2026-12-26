-- Applications, matches, reply window, and contact reveal after a match.

create table public.applications (
  id bigint generated always as identity (start with 1000) primary key,
  applicant_case_id bigint not null references public.cases (id),
  target_case_id bigint not null references public.cases (id),
  applicant_user_id bigint not null references public.users (id),
  recipient_user_id bigint not null references public.users (id),
  student_case_id bigint not null references public.cases (id),
  tutor_user_id bigint not null references public.users (id),
  status text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  expiry_notified boolean not null default false,
  constraint applications_status check (
    status in ('pending', 'accepted', 'declined', 'withdrawn', 'missed', 'closed')
  )
);

create unique index uq_pending_application_pair
  on public.applications (applicant_case_id, target_case_id)
  where status = 'pending';

create index applications_applicant_user_id_idx on public.applications (applicant_user_id);
create index applications_recipient_user_id_idx on public.applications (recipient_user_id);
create index applications_student_case_id_idx on public.applications (student_case_id);
create index applications_expires_at_idx on public.applications (expires_at) where status = 'pending';

create table public.matches (
  id bigint generated always as identity (start with 1000) primary key,
  application_id bigint not null unique references public.applications (id),
  student_case_id bigint not null references public.cases (id),
  tutor_case_id bigint not null references public.cases (id),
  student_user_id bigint not null references public.users (id),
  tutor_user_id bigint not null references public.users (id),
  created_at timestamptz not null default now()
);

create index matches_student_user_id_idx on public.matches (student_user_id);
create index matches_tutor_user_id_idx on public.matches (tutor_user_id);

alter table public.applications enable row level security;
alter table public.applications force row level security;
alter table public.matches enable row level security;
alter table public.matches force row level security;

revoke all on table public.applications from public, anon, authenticated;
revoke all on table public.matches from public, anon, authenticated;

create or replace function private.is_premium(p_user public.users, p_now timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_user.premium_until is not null and p_user.premium_until > p_now;
$$;

create or replace function private.has_contact(p_user public.users)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_user.phone is not null and p_user.phone_is_whatsapp is not null;
$$;

create or replace function private.effective_status(p_application public.applications, p_now timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_application.status = 'pending' and p_now >= p_application.expires_at then 'missed'
    else p_application.status
  end;
$$;

create or replace function private.close_open_applications(p_case_id bigint, p_now timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.applications
  set status = 'closed', responded_at = p_now
  where status in ('pending', 'missed')
    and (applicant_case_id = p_case_id or target_case_id = p_case_id);
end;
$$;

create or replace function private.ensure_acceptable(p_case public.cases, p_now timestamptz)
returns public.cases
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.cases := p_case;
begin
  if target.status = 'open' then
    return target;
  end if;
  if target.status = 'hidden' and target.hidden_reason = 'inactive' then
    update public.cases
    set status = 'open', hidden_reason = null, hidden_note = null,
        inactivity_prompted_at = null, updated_at = p_now
    where id = target.id
    returning * into target;
    return target;
  end if;
  raise exception 'case_unavailable' using errcode = 'P0001';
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
  match_count integer;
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
    select count(*)::int into match_count
    from public.matches m
    where m.tutor_user_id = p_case.owner_id;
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
      'lifetimeMatchCount', match_count,
      'createdAt', p_case.created_at,
      'hiddenReason', case when p_include_owner then p_case.hidden_reason else null end
    )
  );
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

  perform private.close_open_applications(target.id, now());
  return private.case_json(target, true);
end;
$$;

create or replace function public.apply_to_case(p_applicant_number text, p_target_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  applicant_parsed record;
  target_parsed record;
  applicant_case public.cases;
  target_case public.cases;
  reverse public.applications;
  previous public.applications;
  declined public.applications;
  created public.applications;
  pair_student_case_id bigint;
  pair_tutor_user_id bigint;
  now_ts timestamptz := now();
begin
  actor := private.require_actor();
  if not private.has_contact(actor) then
    raise exception 'contact_required' using errcode = 'P0001';
  end if;

  select * into applicant_parsed from private.parse_case_number(p_applicant_number);
  select * into target_parsed from private.parse_case_number(p_target_number);
  select * into applicant_case from public.cases where id = applicant_parsed.id and kind = applicant_parsed.kind;
  select * into target_case from public.cases where id = target_parsed.id and kind = target_parsed.kind;

  if applicant_case.id is null or target_case.id is null then
    raise exception 'case_not_found' using errcode = 'P0001';
  end if;
  if applicant_case.owner_id <> actor.id then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  if applicant_case.id = target_case.id or applicant_case.owner_id = target_case.owner_id then
    raise exception 'own_case' using errcode = 'P0001';
  end if;
  if applicant_case.kind = target_case.kind then
    raise exception 'same_kind' using errcode = 'P0001';
  end if;
  if applicant_case.status <> 'open' or target_case.status <> 'open' or target_case.owner_id is null then
    raise exception 'case_unavailable' using errcode = 'P0001';
  end if;

  select * into reverse
  from public.applications
  where applicant_case_id = target_case.id
    and target_case_id = applicant_case.id
    and status = 'pending';
  if reverse.id is not null and now_ts < reverse.expires_at then
    return jsonb_build_object(
      'id', reverse.id,
      'status', reverse.status,
      'reverse', true,
      'expiresAt', reverse.expires_at
    );
  end if;

  if applicant_case.kind = 'student' then
    pair_student_case_id := applicant_case.id;
    pair_tutor_user_id := target_case.owner_id;
  else
    pair_student_case_id := target_case.id;
    pair_tutor_user_id := applicant_case.owner_id;
  end if;

  select * into declined
  from public.applications as declined_app
  where declined_app.student_case_id = pair_student_case_id
    and declined_app.tutor_user_id = pair_tutor_user_id
    and declined_app.applicant_user_id = actor.id
    and declined_app.status = 'declined';
  if declined.id is not null then
    raise exception 'declined_before' using errcode = 'P0001';
  end if;

  select * into previous
  from public.applications
  where applicant_case_id = applicant_case.id
    and target_case_id = target_case.id
  order by created_at desc
  limit 1;

  if previous.id is not null then
    if private.effective_status(previous, now_ts) = 'pending' then
      raise exception 'already_pending' using errcode = 'P0001';
    end if;
    if private.effective_status(previous, now_ts) = 'declined' then
      raise exception 'declined_before' using errcode = 'P0001';
    end if;
    if private.effective_status(previous, now_ts) in ('missed', 'withdrawn', 'closed') then
      if now_ts < previous.created_at + interval '12 hours' then
        raise exception 'cooldown' using errcode = 'P0001';
      end if;
      if previous.status = 'pending' then
        update public.applications set status = 'missed' where id = previous.id;
      end if;
      if previous.status in ('pending', 'missed') then
        update public.applications set status = 'closed' where id = previous.id and status = 'missed';
      end if;
    end if;
  end if;

  insert into public.applications (
    applicant_case_id, target_case_id, applicant_user_id, recipient_user_id,
    student_case_id, tutor_user_id, status, created_at, expires_at
  ) values (
    applicant_case.id, target_case.id, actor.id, target_case.owner_id,
    pair_student_case_id, pair_tutor_user_id, 'pending', now_ts, now_ts + interval '12 hours'
  )
  returning * into created;

  return jsonb_build_object(
    'id', created.id,
    'status', created.status,
    'reverse', false,
    'expiresAt', created.expires_at
  );
end;
$$;

create or replace function public.accept_application(p_application_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  application public.applications;
  applicant_case public.cases;
  target_case public.cases;
  student_case public.cases;
  tutor_case public.cases;
  created public.matches;
  now_ts timestamptz := now();
  claimed integer;
  first_id bigint;
  second_id bigint;
begin
  actor := private.require_actor();
  select * into application from public.applications where id = p_application_id for update;
  if application.id is null then
    raise exception 'application_not_found' using errcode = 'P0001';
  end if;
  if application.recipient_user_id <> actor.id then
    raise exception 'wrong_user' using errcode = 'P0001';
  end if;

  if private.effective_status(application, now_ts) = 'pending' then
    null;
  elsif private.effective_status(application, now_ts) = 'missed' then
    if not private.is_premium(actor, now_ts) then
      raise exception 'premium_required' using errcode = 'P0001';
    end if;
  else
    raise exception 'not_acceptable' using errcode = 'P0001';
  end if;

  first_id := least(application.applicant_case_id, application.target_case_id);
  second_id := greatest(application.applicant_case_id, application.target_case_id);
  perform 1 from public.cases where id = first_id for update;
  perform 1 from public.cases where id = second_id for update;

  select * into applicant_case from public.cases where id = application.applicant_case_id;
  select * into target_case from public.cases where id = application.target_case_id;
  applicant_case := private.ensure_acceptable(applicant_case, now_ts);
  target_case := private.ensure_acceptable(target_case, now_ts);

  if applicant_case.kind = 'student' then
    student_case := applicant_case;
    tutor_case := target_case;
  else
    student_case := target_case;
    tutor_case := applicant_case;
  end if;

  update public.cases
  set status = 'matched', updated_at = now_ts
  where id = student_case.id and status = 'open';
  get diagnostics claimed = row_count;
  if claimed <> 1 then
    raise exception 'case_unavailable' using errcode = 'P0001';
  end if;

  update public.applications
  set status = 'accepted', responded_at = now_ts
  where id = application.id;

  insert into public.matches (
    application_id, student_case_id, tutor_case_id, student_user_id, tutor_user_id, created_at
  ) values (
    application.id, student_case.id, tutor_case.id, student_case.owner_id, tutor_case.owner_id, now_ts
  )
  returning * into created;

  update public.users set consecutive_misses = 0 where id = actor.id;

  update public.applications
  set status = 'closed', responded_at = now_ts
  where student_case_id = student_case.id
    and id <> application.id
    and status in ('pending', 'missed');

  return jsonb_build_object(
    'id', created.id,
    'applicationId', application.id,
    'studentCaseId', created.student_case_id,
    'tutorCaseId', created.tutor_case_id
  );
end;
$$;

create or replace function public.decline_application(p_application_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  application public.applications;
  now_ts timestamptz := now();
begin
  actor := private.require_actor();
  select * into application from public.applications where id = p_application_id for update;
  if application.id is null then
    raise exception 'application_not_found' using errcode = 'P0001';
  end if;
  if application.recipient_user_id <> actor.id then
    raise exception 'wrong_user' using errcode = 'P0001';
  end if;
  if private.effective_status(application, now_ts) <> 'pending' then
    raise exception 'not_acceptable' using errcode = 'P0001';
  end if;

  update public.applications
  set status = 'declined', responded_at = now_ts
  where id = application.id
  returning * into application;

  update public.users set consecutive_misses = 0 where id = actor.id;
  return jsonb_build_object('id', application.id, 'status', application.status);
end;
$$;

create or replace function public.withdraw_application(p_application_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.users;
  application public.applications;
  now_ts timestamptz := now();
begin
  actor := private.require_actor();
  select * into application from public.applications where id = p_application_id for update;
  if application.id is null then
    raise exception 'application_not_found' using errcode = 'P0001';
  end if;
  if application.applicant_user_id <> actor.id then
    raise exception 'wrong_user' using errcode = 'P0001';
  end if;
  if private.effective_status(application, now_ts) <> 'pending' then
    raise exception 'not_acceptable' using errcode = 'P0001';
  end if;

  update public.applications
  set status = 'withdrawn', responded_at = now_ts
  where id = application.id
  returning * into application;

  return jsonb_build_object('id', application.id, 'status', application.status);
end;
$$;

create or replace function private.expire_due_applications(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  expired_count integer := 0;
  application public.applications;
begin
  for application in
    select * from public.applications
    where status = 'pending' and expires_at <= p_now
    for update
  loop
    update public.applications set status = 'missed' where id = application.id;
    update public.users
    set consecutive_misses = consecutive_misses + 1
    where id = application.recipient_user_id;
    expired_count := expired_count + 1;
  end loop;
  return expired_count;
end;
$$;

create or replace function public.list_my_applications()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.users;
  result jsonb := '[]'::jsonb;
  item public.applications;
  now_ts timestamptz := now();
begin
  actor := private.current_user_row();
  for item in
    select * from public.applications
    where applicant_user_id = actor.id or recipient_user_id = actor.id
    order by created_at desc
  loop
    result := result || jsonb_build_array(
      jsonb_build_object(
        'id', item.id,
        'applicantCaseId', item.applicant_case_id,
        'targetCaseId', item.target_case_id,
        'direction', case when item.applicant_user_id = actor.id then 'sent' else 'received' end,
        'status', private.effective_status(item, now_ts),
        'expiresAt', item.expires_at,
        'createdAt', item.created_at
      )
    );
  end loop;
  return result;
end;
$$;

create or replace function public.list_my_matches()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.users;
  result jsonb := '[]'::jsonb;
  item public.matches;
  counterpart public.users;
begin
  actor := private.current_user_row();
  for item in
    select * from public.matches
    where student_user_id = actor.id or tutor_user_id = actor.id
    order by created_at desc
  loop
    if item.student_user_id = actor.id then
      select * into counterpart from public.users where id = item.tutor_user_id;
    else
      select * into counterpart from public.users where id = item.student_user_id;
    end if;
    result := result || jsonb_build_array(
      jsonb_build_object(
        'id', item.id,
        'studentCaseId', item.student_case_id,
        'tutorCaseId', item.tutor_case_id,
        'createdAt', item.created_at,
        'contact', jsonb_build_object(
          'phone', counterpart.phone,
          'phoneIsWhatsapp', counterpart.phone_is_whatsapp,
          'wechat', counterpart.wechat
        )
      )
    );
  end loop;
  return result;
end;
$$;

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'expire-due-applications',
  '* * * * *',
  $$select private.expire_due_applications()$$
);

revoke all on function private.is_premium(public.users, timestamptz) from public, anon, authenticated;
revoke all on function private.has_contact(public.users) from public, anon, authenticated;
revoke all on function private.effective_status(public.applications, timestamptz) from public, anon, authenticated;
revoke all on function private.close_open_applications(bigint, timestamptz) from public, anon, authenticated;
revoke all on function private.ensure_acceptable(public.cases, timestamptz) from public, anon, authenticated;
revoke all on function private.expire_due_applications(timestamptz) from public, anon, authenticated;

revoke all on function public.apply_to_case(text, text) from public, anon;
revoke all on function public.accept_application(bigint) from public, anon;
revoke all on function public.decline_application(bigint) from public, anon;
revoke all on function public.withdraw_application(bigint) from public, anon;
revoke all on function public.list_my_applications() from public, anon;
revoke all on function public.list_my_matches() from public, anon;

grant execute on function public.apply_to_case(text, text) to authenticated;
grant execute on function public.accept_application(bigint) to authenticated;
grant execute on function public.decline_application(bigint) to authenticated;
grant execute on function public.withdraw_application(bigint) to authenticated;
grant execute on function public.list_my_applications() to authenticated;
grant execute on function public.list_my_matches() to authenticated;
