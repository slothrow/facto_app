-- 11단계(PROMPTS_11): 하린 시간표 사용성 개선.
-- ① 기본 종류 추가(학교·자체수업·체험학습) ② 숙제 "하는 날"을 요일·날짜로(예전 학원·한 번만 숙제는 보이는 결과 그대로 옮김)
-- ③ 토·일 칸 표(kid_weekend_items). 기존 데이터는 지우지 않는다. 예전 칸(repeat_type·due_rule·due_date)은 남겨 두고 더 이상 쓰지 않는다.

-- 1) 기본 종류: 이름이 없을 때만 넣는다(기존 사용자 데이터에도 추가)
insert into public.kid_categories (name, color, emoji, is_travel, is_activity, default_minutes, sort)
select v.name, v.color, v.emoji, false, false, v.default_minutes, v.sort
from (values
  ('학교', '#b9e4d6', '🏫', 60, 0),
  ('자체수업', '#fde68a', '📝', 50, 7),
  ('체험학습', '#c7d2fe', '🎒', 120, 8)
) as v(name, color, emoji, default_minutes, sort)
where not exists (select 1 from public.kid_categories c where c.name = v.name);

-- 2) 숙제: 매주 반복 요일(1=월 … 7=일) + 특정 날짜 + 요일·날짜별 메모
alter table public.kid_homeworks
  add column if not exists specific_dates date[] not null default '{}',
  add column if not exists day_memos jsonb not null default '{}'::jsonb;
alter table public.kid_homeworks alter column repeat_type set default 'daily';
alter table public.kid_homeworks drop constraint if exists kid_homeworks_weekdays_check;
alter table public.kid_homeworks add constraint kid_homeworks_weekdays_check check (weekdays is null or weekdays <@ array[1, 2, 3, 4, 5, 6, 7]);
alter table public.kid_homeworks drop constraint if exists kid_homeworks_day_memos_check;
alter table public.kid_homeworks add constraint kid_homeworks_day_memos_check check (jsonb_typeof(day_memos) = 'object');

-- 예전 학원 숙제: 지금 대표 시간표(없으면 맨 위) 기준으로 계산되던 요일을 매주 반복 요일로 옮긴다.
-- 수업 요일 → 숙제 요일: 당일이면 그 요일, 전날이면 직전 평일(월요일 수업이면 금요일)
update public.kid_homeworks h
set weekdays = coalesce((
      select array_agg(distinct d order by d)
      from (
        select case when h.due_rule = 'same_day' then b.weekday when b.weekday = 1 then 5 else b.weekday - 1 end as d
        from public.kid_blocks b
        where b.activity_id = h.activity_id
          and b.timetable_id = (select t.id from public.kid_timetables t order by t.is_main desc, t.sort limit 1)
      ) x
    ), '{}'),
    repeat_type = 'daily'
where h.repeat_type = 'academy';

-- 예전 "한 번만" 숙제: 마감일을 특정 날짜로
update public.kid_homeworks
set specific_dates = case when due_date is null then '{}' else array[due_date] end,
    weekdays = '{}',
    repeat_type = 'daily'
where repeat_type = 'once';
