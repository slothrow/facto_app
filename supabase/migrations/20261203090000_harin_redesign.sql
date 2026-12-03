-- (PROMPTS_12) 하린 시간표 재설계: 칸 추가만, 데이터 삭제 없음.
-- 1) 시간표마다 보이는 시간 범위
alter table public.kid_timetables
  add column if not exists view_start text not null default '13:00',
  add column if not exists view_end text not null default '23:00';

-- 2) 시간표 칸에 보일 짧은 이름(숙제 4자, 학원·블록 5자). 비어 있으면 원래 이름 앞글자를 자동으로 쓴다
alter table public.kid_homeworks add column if not exists short_name text;
alter table public.kid_activities add column if not exists short_name text;
alter table public.kid_blocks add column if not exists short_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'kid_homeworks_short_name_len') then
    alter table public.kid_homeworks add constraint kid_homeworks_short_name_len check (short_name is null or char_length(short_name) <= 4);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'kid_activities_short_name_len') then
    alter table public.kid_activities add constraint kid_activities_short_name_len check (short_name is null or char_length(short_name) <= 5);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'kid_blocks_short_name_len') then
    alter table public.kid_blocks add constraint kid_blocks_short_name_len check (short_name is null or char_length(short_name) <= 5);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'kid_timetables_view_range') then
    alter table public.kid_timetables add constraint kid_timetables_view_range
      check (view_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and view_end ~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$' and view_start < view_end);
  end if;
end $$;

-- 긴 이름은 지우지 않고, 짧은 이름 칸에 처음 4·5자를 넣어 둔다(새 칸이라 기존 값을 바꾸지 않는다)
update public.kid_homeworks set short_name = left(name, 4) where short_name is null and char_length(name) > 4;
update public.kid_activities set short_name = left(name, 5) where short_name is null and char_length(name) > 5;
update public.kid_blocks set short_name = left(title, 5) where short_name is null and title is not null and char_length(title) > 5;

-- 백업 복원 함수에 새 칸 반영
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
  v_weekend jsonb;
begin
  if not (p_data ? 'kid_timetables' and p_data ? 'kid_categories' and p_data ? 'kid_activities' and p_data ? 'kid_blocks') then
    return;
  end if;

  v_hw := coalesce(p_data -> 'kid_homeworks', (select jsonb_agg(to_jsonb(h)) from public.kid_homeworks h), '[]'::jsonb);
  v_chk := coalesce(p_data -> 'kid_homework_checks', (select jsonb_agg(to_jsonb(c)) from public.kid_homework_checks c), '[]'::jsonb);
  v_items := coalesce(p_data -> 'kid_block_items', (select jsonb_agg(to_jsonb(i)) from public.kid_block_items i), '[]'::jsonb);
  v_weekend := coalesce(p_data -> 'kid_weekend_items', (select jsonb_agg(to_jsonb(w)) from public.kid_weekend_items w), '[]'::jsonb);

  delete from public.kid_weekend_items where true;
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

  insert into public.kid_categories (name, color, emoji, is_travel, is_activity, default_minutes, sort)
  select v.name, v.color, v.emoji, false, false, v.default_minutes, v.sort
  from (values
    ('학교', '#b9e4d6', '🏫', 60, 0),
    ('자체수업', '#fde68a', '📝', 50, 7),
    ('체험학습', '#c7d2fe', '🎒', 120, 8)
  ) as v(name, color, emoji, default_minutes, sort)
  where not exists (select 1 from public.kid_categories c where c.name = v.name);

  insert into public.kid_activities (id, name, emoji, color, place, memo, travel_minutes, is_home, sort, short_name)
  select id, name, coalesce(emoji, ''), color, place, memo, coalesce(travel_minutes, 20), coalesce(is_home, false), coalesce(sort, 0), short_name
  from jsonb_populate_recordset(null::public.kid_activities, p_data -> 'kid_activities');

  insert into public.kid_timetables (id, name, memo, is_main, sort, created_at, view_start, view_end)
  select id, name, memo, coalesce(is_main, false), coalesce(sort, 0), coalesce(created_at, now()),
         coalesce(view_start, '13:00'), coalesce(view_end, '23:00')
  from jsonb_populate_recordset(null::public.kid_timetables, p_data -> 'kid_timetables');

  insert into public.kid_blocks (id, timetable_id, weekday, start_time, end_time, category_id, activity_id, title, memo,
                                 travel_before_override, travel_after_override, short_name)
  select id, timetable_id, weekday, start_time, end_time, category_id, activity_id, title, memo,
         travel_before_override, travel_after_override, short_name
  from jsonb_populate_recordset(null::public.kid_blocks, p_data -> 'kid_blocks');

  insert into public.kid_homeworks (id, name, subject, emoji, minutes, memo, active, repeat_type, weekdays, activity_id,
                                    due_rule, due_date, sort, specific_dates, day_memos, short_name)
  select h.id, h.name, coalesce(h.subject, 'other'), coalesce(h.emoji, ''), h.minutes, h.memo, coalesce(h.active, true),
         coalesce(h.repeat_type, 'daily'), coalesce(h.weekdays, '{}'),
         case when h.activity_id in (select a.id from public.kid_activities a) then h.activity_id else null end,
         h.due_rule, h.due_date, coalesce(h.sort, 0), coalesce(h.specific_dates, '{}'), coalesce(h.day_memos, '{}'::jsonb), h.short_name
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

  insert into public.kid_weekend_items (id, timetable_id, day, category_id, title, start_time, minutes, memo, sort, homework_id)
  select w.id, w.timetable_id, w.day, w.category_id, w.title, w.start_time, w.minutes, w.memo, coalesce(w.sort, 0),
         case when w.homework_id in (select x.id from public.kid_homeworks x) then w.homework_id else null end
  from jsonb_populate_recordset(null::public.kid_weekend_items, v_weekend) w
  where w.timetable_id in (select t.id from public.kid_timetables t)
    and w.category_id in (select c.id from public.kid_categories c);
end;
$$;

revoke all on function public.replace_kid_timetable(jsonb) from public, anon;
grant execute on function public.replace_kid_timetable(jsonb) to authenticated;
