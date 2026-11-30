-- (PROMPTS_11 추가) 토·일(주말) 칸 항목을 숙제와 연결할 수 있게 한다. 칸 추가만 하고 기존 데이터는 그대로.
alter table public.kid_weekend_items
  add column if not exists homework_id uuid references public.kid_homeworks (id) on delete set null;
create index if not exists kid_weekend_items_homework_idx on public.kid_weekend_items (homework_id);

-- 백업 복원 함수에 homework_id 반영(CREATE OR REPLACE)
-- 4) 백업 복원: 숙제의 새 칸·토일 항목 반영. 백업에 토일 항목이 없으면(예전 백업) 지금 것을 지켜 다시 넣는다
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

  -- 예전 백업에 없는 기본 종류(학교·자체수업·체험학습)는 이름이 없을 때만 다시 넣는다
  insert into public.kid_categories (name, color, emoji, is_travel, is_activity, default_minutes, sort)
  select v.name, v.color, v.emoji, false, false, v.default_minutes, v.sort
  from (values
    ('학교', '#b9e4d6', '🏫', 60, 0),
    ('자체수업', '#fde68a', '📝', 50, 7),
    ('체험학습', '#c7d2fe', '🎒', 120, 8)
  ) as v(name, color, emoji, default_minutes, sort)
  where not exists (select 1 from public.kid_categories c where c.name = v.name);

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
                                    due_rule, due_date, sort, specific_dates, day_memos)
  select h.id, h.name, coalesce(h.subject, 'other'), coalesce(h.emoji, ''), h.minutes, h.memo, coalesce(h.active, true),
         coalesce(h.repeat_type, 'daily'), coalesce(h.weekdays, '{}'),
         case when h.activity_id in (select a.id from public.kid_activities a) then h.activity_id else null end,
         h.due_rule, h.due_date, coalesce(h.sort, 0), coalesce(h.specific_dates, '{}'), coalesce(h.day_memos, '{}'::jsonb)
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
