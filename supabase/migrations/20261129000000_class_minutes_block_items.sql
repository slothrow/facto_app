-- 42~46단계(PROMPTS_9): 반 수업 길이(기간 한정 포함), 토요 보강 다인원, 하린 블록 안 할 일.
-- 기존 데이터는 지우지 않는다. 칸·표 추가와 제약 완화(한 타임 1명 → 여러 명)만 한다.

-- 1) 반 수업 길이. 기본 50분. minutes_from~minutes_to(수업월 'YYYY-MM')를 정하면 그 기간에만 lesson_minutes, 밖은 50분
alter table public.classes
  add column if not exists lesson_minutes int not null default 50,
  add column if not exists minutes_from text,
  add column if not exists minutes_to text;
alter table public.sim_classes
  add column if not exists lesson_minutes int not null default 50,
  add column if not exists minutes_from text,
  add column if not exists minutes_to text;

do $$
declare t text;
begin
  foreach t in array array['classes', 'sim_classes']
  loop
    if not exists (select 1 from pg_constraint where conname = t || '_lesson_minutes_check') then
      execute format('alter table public.%I add constraint %I check (lesson_minutes between 30 and 120 and lesson_minutes %% 10 = 0)', t, t || '_lesson_minutes_check');
    end if;
    if not exists (select 1 from pg_constraint where conname = t || '_minutes_period_check') then
      execute format('alter table public.%I add constraint %I check ((minutes_from is null and minutes_to is null) or (minutes_from ~ ''^[0-9]{4}-(0[1-9]|1[0-2])$'' and minutes_to ~ ''^[0-9]{4}-(0[1-9]|1[0-2])$'' and minutes_from <= minutes_to))', t, t || '_minutes_period_check');
    end if;
  end loop;
end;
$$;

-- 2) 토요 보강: 한 타임에 여러 명. 같은 학생이 같은 날 같은 타임에 두 번 들어가는 것만 막는다
alter table public.makeup_bookings drop constraint if exists makeup_bookings_date_start_time_key;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'makeup_bookings_student_date_time_key') then
    alter table public.makeup_bookings add constraint makeup_bookings_student_date_time_key unique (student_id, date, start_time);
  end if;
end;
$$;

-- 3) 하린 시간표 블록 안 할 일(도서관 등). 숙제 목록의 숙제와 연결할 수 있다
create table if not exists public.kid_block_items (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.kid_blocks (id) on delete cascade,
  homework_id uuid references public.kid_homeworks (id) on delete set null,
  title text not null check (length(title) between 1 and 60),
  minutes int check (minutes is null or minutes between 5 and 300),
  sort double precision not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists kid_block_items_block_idx on public.kid_block_items (block_id);
create index if not exists kid_block_items_homework_idx on public.kid_block_items (homework_id);

drop trigger if exists touch_row on public.kid_block_items;
create trigger touch_row before insert or update on public.kid_block_items for each row execute function public.touch_row();
alter table public.kid_block_items enable row level security;
revoke all on public.kid_block_items from anon;
drop policy if exists "members only" on public.kid_block_items;
create policy "members only" on public.kid_block_items for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));

-- 4) 백업 복원: 반 길이 칸 반영(replace_roster), 시안 적용(apply_sim_draft), 하린 표에 블록 할 일 추가

create or replace function public.replace_roster(p_data jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare k text;
begin
  foreach k in array array['classes', 'students', 'student_siblings', 'enrollments', 'counseling_notes',
                           'waitlist', 'trial_lessons', 'absences']
  loop
    if not (p_data ? k) then
      raise exception 'missing collection: %', k;
    end if;
  end loop;

  delete from public.sim_drafts where true; -- 시안 반·아이는 함께 지워진다(cascade)
  delete from public.briefings where true;
  delete from public.basic_lesson_plans where true;
  delete from public.class_progress_anchors where true;
  delete from public.makeup_bookings where true;
  delete from public.absences where true;
  delete from public.trial_lessons where true;
  delete from public.waitlist where true;
  delete from public.counseling_notes where true;
  delete from public.enrollments where true;
  delete from public.student_siblings where true;
  delete from public.students where true;
  delete from public.classes where true;

  insert into public.classes (id, weekday, start_time, grade_code, grade_basis_year, alias, opened_on, closed_on, memo,
                              lesson_minutes, minutes_from, minutes_to)
  select id, weekday, start_time, grade_code, grade_basis_year, alias, opened_on, closed_on, memo,
         coalesce(lesson_minutes, 50), minutes_from, minutes_to
  from jsonb_populate_recordset(null::public.classes, p_data -> 'classes');

  insert into public.students (id, name, gender, birthday, grade_code, grade_basis_year, grade_adjust, school,
                               student_phone, guardians, address, registered_on, first_class_on, status,
                               status_from, status_to, leave_reason, availability, notice, needs_review, kakao_search, call_name)
  select id, name, gender, birthday, grade_code, grade_basis_year, coalesce(grade_adjust, 0), school,
         student_phone, coalesce(guardians, '[]'::jsonb), address, registered_on, first_class_on,
         coalesce(status, 'active'), status_from, status_to, leave_reason, coalesce(availability, '{}'::jsonb),
         notice, coalesce(needs_review, false), kakao_search, call_name
  from jsonb_populate_recordset(null::public.students, p_data -> 'students');

  insert into public.student_siblings (student_id, sibling_id)
  select student_id, sibling_id
  from jsonb_populate_recordset(null::public.student_siblings, p_data -> 'student_siblings');

  insert into public.enrollments (id, student_id, class_id, start_date, end_date)
  select id, student_id, class_id, start_date, end_date
  from jsonb_populate_recordset(null::public.enrollments, p_data -> 'enrollments');

  insert into public.counseling_notes (id, student_id, date, type, content, next_contact_on)
  select id, student_id, date, type, coalesce(content, ''), next_contact_on
  from jsonb_populate_recordset(null::public.counseling_notes, p_data -> 'counseling_notes');

  insert into public.waitlist (id, name, grade_code, grade_basis_year, birthday, guardian, wish, inquired_on,
                               source, stage, stage_history, memo, student_id, wish_start_month)
  select id, name, grade_code, grade_basis_year, birthday, guardian, coalesce(wish, '{}'::jsonb), inquired_on,
         source, coalesce(stage, 'inquiry'), coalesce(stage_history, '[]'::jsonb), memo, student_id, wish_start_month
  from jsonb_populate_recordset(null::public.waitlist, p_data -> 'waitlist');

  insert into public.trial_lessons (id, date, class_id, waitlist_id, name, memo, start_time, grade_code, grade_basis_year)
  select id, date, class_id, waitlist_id, coalesce(name, ''), memo, start_time, grade_code, grade_basis_year
  from jsonb_populate_recordset(null::public.trial_lessons, p_data -> 'trial_lessons');

  insert into public.absences (date, class_id, student_id)
  select date, class_id, student_id
  from jsonb_populate_recordset(null::public.absences, p_data -> 'absences');

  insert into public.makeup_bookings (id, student_id, date, start_time, memo)
  select id, student_id, date, start_time, memo
  from jsonb_populate_recordset(null::public.makeup_bookings, coalesce(p_data -> 'makeup_bookings', '[]'::jsonb));

  insert into public.class_progress_anchors (id, class_id, course_month, stage, unit, unit_week, memo)
  select id, class_id, course_month, stage, unit, coalesce(unit_week, 1), memo
  from jsonb_populate_recordset(null::public.class_progress_anchors, coalesce(p_data -> 'class_progress_anchors', '[]'::jsonb));

  insert into public.basic_lesson_plans (id, class_id, date, title, text)
  select id, class_id, date, coalesce(title, ''), coalesce(text, '')
  from jsonb_populate_recordset(null::public.basic_lesson_plans, coalesce(p_data -> 'basic_lesson_plans', '[]'::jsonb));

  -- 문구 저장소는 반·학생과 연결이 없다. 예전 백업(문구 없음)을 복원해도 지금 문구는 남긴다
  if p_data ? 'briefing_texts' then
    delete from public.briefing_texts where true;
    insert into public.briefing_texts (code, text)
    select code, coalesce(text, '')
    from jsonb_populate_recordset(null::public.briefing_texts, p_data -> 'briefing_texts');
  end if;

  insert into public.briefings (id, date, class_id, student_id, kind, code, text_snapshot, shared_at, shared_by)
  select id, date, class_id, student_id, coalesce(kind, 'class'), code, coalesce(text_snapshot, ''), coalesce(shared_at, now()), shared_by
  from jsonb_populate_recordset(null::public.briefings, coalesce(p_data -> 'briefings', '[]'::jsonb));

  -- 27단계 개인 문구. 예전 백업(없음)을 복원해도 지금 문구는 남긴다
  if p_data ? 'personal_briefing_texts' then
    delete from public.personal_briefing_texts where true;
    insert into public.personal_briefing_texts (code, text)
    select code, coalesce(text, '')
    from jsonb_populate_recordset(null::public.personal_briefing_texts, p_data -> 'personal_briefing_texts');
  end if;

  -- 4단계 시안. 예전 백업에는 없으므로 없으면 빈 목록
  insert into public.sim_drafts (id, name, base_date, source_draft_id, status, grade_view, memo, edited_at,
                                 applied_at, applied_summary, base_snapshot)
  select id, name, base_date, null, coalesce(status, 'editing'), coalesce(grade_view, 'current'), memo,
         coalesce(edited_at, now()), applied_at, applied_summary, coalesce(base_snapshot, '{"classes":[],"members":[]}'::jsonb)
  from jsonb_populate_recordset(null::public.sim_drafts, coalesce(p_data -> 'sim_drafts', '[]'::jsonb));
  update public.sim_drafts d set source_draft_id = r.source_draft_id
  from jsonb_populate_recordset(null::public.sim_drafts, coalesce(p_data -> 'sim_drafts', '[]'::jsonb)) r
  where d.id = r.id and r.source_draft_id is not null
    and exists (select 1 from public.sim_drafts x where x.id = r.source_draft_id);

  insert into public.sim_classes (id, draft_id, source_class_id, weekday, start_time, grade_code, grade_basis_year,
                                  alias, memo, removed, merged_into, start_stage, start_unit,
                                  lesson_minutes, minutes_from, minutes_to)
  select id, draft_id, source_class_id, weekday, start_time, grade_code, grade_basis_year,
         alias, memo, coalesce(removed, false), merged_into, start_stage, start_unit,
         coalesce(lesson_minutes, 50), minutes_from, minutes_to
  from jsonb_populate_recordset(null::public.sim_classes, coalesce(p_data -> 'sim_classes', '[]'::jsonb));

  insert into public.sim_members (id, draft_id, sim_class_id, student_id, waitlist_id, temp_name, tag, memo)
  select id, draft_id, sim_class_id, student_id, waitlist_id, temp_name, coalesce(tag, 'keep'), memo
  from jsonb_populate_recordset(null::public.sim_members, coalesce(p_data -> 'sim_members', '[]'::jsonb));

  -- 5단계: 출석 확인(반이 지워지며 함께 지워짐). 예전 백업에는 없으면 빈 목록
  insert into public.attendance_checks (date, class_id, checked_at, checked_by)
  select date, class_id, coalesce(checked_at, now()), checked_by
  from jsonb_populate_recordset(null::public.attendance_checks, coalesce(p_data -> 'attendance_checks', '[]'::jsonb));

  -- 할 일·할 일 상태는 반·학생과 연결이 없다. 예전 백업(없음)을 복원해도 지금 것은 남긴다
  if p_data ? 'tasks' then
    delete from public.tasks where true;
    insert into public.tasks (id, title, due_date, memo, category, created_at, created_by)
    select id, title, due_date, memo, category, coalesce(created_at, now()), created_by
    from jsonb_populate_recordset(null::public.tasks, p_data -> 'tasks');
  end if;
  if p_data ? 'task_templates' then
    delete from public.task_templates where true;
    insert into public.task_templates (id, title, description, category, recurrence, lead_days, enabled, sort, memo)
    select id, title, description, category, recurrence, coalesce(lead_days, 0), coalesce(enabled, true), coalesce(sort, 0), memo
    from jsonb_populate_recordset(null::public.task_templates, p_data -> 'task_templates');
  end if;
  if p_data ? 'task_states' then
    delete from public.task_states where true;
    insert into public.task_states (task_key, status, snooze_until, memo, done_at, done_by)
    select task_key, status, snooze_until, memo, done_at, done_by
    from jsonb_populate_recordset(null::public.task_states, p_data -> 'task_states');
  end if;
  -- 26단계 할 일 달력. 예전 백업(없음)을 복원해도 지금 것은 남긴다
  if p_data ? 'todos' then
    delete from public.todos where true;
    insert into public.todos (id, date, text, done, starred, sort, created_by)
    select id, date, text, coalesce(done, false), coalesce(starred, false), coalesce(sort, 0), created_by
    from jsonb_populate_recordset(null::public.todos, p_data -> 'todos');
  end if;
end;
$$;

revoke all on function public.replace_roster(jsonb) from public, anon;
grant execute on function public.replace_roster(jsonb) to authenticated;

create or replace function public.apply_sim_draft(p_draft_id uuid, p_change jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_draft jsonb;
  t text;
  cols text[];
  col_list text;
  set_list text;
  -- 실행 순서: 참조되는 표부터
  tables constant text[] := array['classes', 'students', 'enrollments', 'counseling_notes', 'waitlist',
                                  'trial_lessons', 'class_progress_anchors', 'basic_lesson_plans'];
begin
  -- 같은 시안을 두 번 적용하지 않게 잠그고 확인
  select status into v_status from public.sim_drafts where id = p_draft_id for update;
  if not found then
    raise exception 'draft not found';
  end if;
  if v_status <> 'editing' then
    raise exception 'draft is not editable (status: %)', v_status;
  end if;

  foreach t in array tables
  loop
    if jsonb_array_length(coalesce(p_change -> 'upsert' -> t, '[]'::jsonb)) = 0 then
      continue;
    end if;
    cols := case t
      when 'classes' then array['id', 'weekday', 'start_time', 'grade_code', 'grade_basis_year', 'alias', 'opened_on', 'closed_on', 'memo',
                                  'lesson_minutes', 'minutes_from', 'minutes_to']
      when 'students' then array['id', 'name', 'gender', 'birthday', 'grade_code', 'grade_basis_year', 'grade_adjust', 'school',
                                 'student_phone', 'guardians', 'address', 'registered_on', 'first_class_on', 'status',
                                 'status_from', 'status_to', 'leave_reason', 'availability', 'notice', 'needs_review', 'kakao_search', 'call_name']
      when 'enrollments' then array['id', 'student_id', 'class_id', 'start_date', 'end_date']
      when 'counseling_notes' then array['id', 'student_id', 'date', 'type', 'content', 'next_contact_on']
      when 'waitlist' then array['id', 'name', 'grade_code', 'grade_basis_year', 'birthday', 'guardian', 'wish', 'inquired_on',
                                 'source', 'stage', 'stage_history', 'memo', 'student_id', 'wish_start_month']
      when 'trial_lessons' then array['id', 'date', 'class_id', 'waitlist_id', 'name', 'memo', 'start_time', 'grade_code', 'grade_basis_year']
      when 'class_progress_anchors' then array['id', 'class_id', 'course_month', 'stage', 'unit', 'memo']
      when 'basic_lesson_plans' then array['id', 'class_id', 'date', 'title', 'text']
    end;
    select string_agg(format('%I', c), ', '), string_agg(format('%I = excluded.%I', c, c), ', ')
      into col_list, set_list
      from unnest(cols) as c;
    execute format(
      'insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1) on conflict (id) do update set %3$s',
      t, col_list, set_list)
    using p_change -> 'upsert' -> t;
  end loop;

  -- 시작 전에 끝나는 배정은 지운다
  delete from public.enrollments
  where id in (select (x ->> 'id')::uuid from jsonb_array_elements(coalesce(p_change -> 'remove' -> 'enrollments', '[]'::jsonb)) x);

  -- 시안: 적용됨 + 적용 시각·결과 요약(이후 읽기 전용)
  v_draft := p_change -> 'upsert' -> 'sim_drafts' -> 0;
  update public.sim_drafts
     set status = 'applied',
         applied_at = coalesce((v_draft ->> 'applied_at')::timestamptz, now()),
         applied_summary = v_draft -> 'applied_summary',
         edited_at = now()
   where id = p_draft_id;
end;
$$;

revoke all on function public.apply_sim_draft(uuid, jsonb) from public, anon;
grant execute on function public.apply_sim_draft(uuid, jsonb) to authenticated;

create or replace function public.replace_kid_timetable(p_data jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_hw jsonb;
  v_chk jsonb;
  v_items jsonb;
begin
  if not (p_data ? 'kid_timetables' and p_data ? 'kid_categories' and p_data ? 'kid_activities' and p_data ? 'kid_blocks') then
    return;
  end if;

  -- 숙제·블록 할 일 항목이 백업에 없으면(예전 백업) 지금 것을 지켜 다시 넣는다
  v_hw := coalesce(p_data -> 'kid_homeworks', (select jsonb_agg(to_jsonb(h)) from public.kid_homeworks h), '[]'::jsonb);
  v_chk := coalesce(p_data -> 'kid_homework_checks', (select jsonb_agg(to_jsonb(c)) from public.kid_homework_checks c), '[]'::jsonb);
  v_items := coalesce(p_data -> 'kid_block_items', (select jsonb_agg(to_jsonb(i)) from public.kid_block_items i), '[]'::jsonb);

  delete from public.kid_block_items where true;
  delete from public.kid_homework_checks where true;
  delete from public.kid_homeworks where true;
  delete from public.kid_blocks where true;
  delete from public.kid_timetables where true;
  delete from public.kid_activities where true;
  delete from public.kid_categories where true;

  insert into public.kid_categories (id, name, color, emoji, is_travel, is_activity, default_minutes, sort)
  select id, name, color, coalesce(emoji, ''), coalesce(is_travel, false), coalesce(is_activity, false), coalesce(default_minutes, 50), coalesce(sort, 0)
  from jsonb_populate_recordset(null::public.kid_categories, p_data -> 'kid_categories');

  insert into public.kid_activities (id, name, emoji, color, place, memo, travel_minutes, is_home, sort)
  select id, name, coalesce(emoji, ''), color, place, memo, coalesce(travel_minutes, 20), coalesce(is_home, false), coalesce(sort, 0)
  from jsonb_populate_recordset(null::public.kid_activities, p_data -> 'kid_activities');

  insert into public.kid_timetables (id, name, memo, is_main, sort, created_at)
  select id, name, memo, coalesce(is_main, false), coalesce(sort, 0), coalesce(created_at, now())
  from jsonb_populate_recordset(null::public.kid_timetables, p_data -> 'kid_timetables');

  insert into public.kid_blocks (id, timetable_id, weekday, start_time, end_time, category_id, activity_id, title, memo,
                                 travel_before_override, travel_after_override)
  select id, timetable_id, weekday, start_time, end_time, category_id, activity_id, title, memo,
         travel_before_override, travel_after_override
  from jsonb_populate_recordset(null::public.kid_blocks, p_data -> 'kid_blocks');

  insert into public.kid_homeworks (id, name, subject, emoji, minutes, memo, active, repeat_type, weekdays, activity_id,
                                    due_rule, due_date, sort)
  select h.id, h.name, coalesce(h.subject, 'other'), coalesce(h.emoji, ''), h.minutes, h.memo, coalesce(h.active, true),
         h.repeat_type, h.weekdays,
         case when h.activity_id in (select a.id from public.kid_activities a) then h.activity_id else null end,
         h.due_rule, h.due_date, coalesce(h.sort, 0)
  from jsonb_populate_recordset(null::public.kid_homeworks, v_hw) h;

  insert into public.kid_homework_checks (date, homework_id, done_at, done_by)
  select c.date, c.homework_id, coalesce(c.done_at, now()), c.done_by
  from jsonb_populate_recordset(null::public.kid_homework_checks, v_chk) c
  where c.homework_id in (select x.id from public.kid_homeworks x);

  insert into public.kid_block_items (id, block_id, homework_id, title, minutes, sort)
  select i.id, i.block_id,
         case when i.homework_id in (select x.id from public.kid_homeworks x) then i.homework_id else null end,
         i.title, i.minutes, coalesce(i.sort, 0)
  from jsonb_populate_recordset(null::public.kid_block_items, v_items) i
  where i.block_id in (select b.id from public.kid_blocks b);
end;
$$;

revoke all on function public.replace_kid_timetable(jsonb) from public, anon;
grant execute on function public.replace_kid_timetable(jsonb) to authenticated;
