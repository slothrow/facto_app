-- 11단계(PROMPTS_11): 하린 시간표 사용성 개선.
-- (PROMPTS_11) 토·일 칸 표.
-- 3) 토·일 칸 항목(시간표 버전마다)
create table if not exists public.kid_weekend_items (
  id uuid primary key default gen_random_uuid(),
  timetable_id uuid not null references public.kid_timetables (id) on delete cascade,
  day int not null check (day in (6, 7)),
  category_id uuid not null references public.kid_categories (id) on delete restrict,
  title text not null check (length(title) between 1 and 60),
  start_time text check (start_time is null or start_time ~ '^([01][0-9]|2[0-3]):[0-5]0$'),
  minutes int check (minutes is null or minutes between 5 and 600),
  memo text check (memo is null or length(memo) <= 200),
  sort double precision not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists kid_weekend_items_timetable_idx on public.kid_weekend_items (timetable_id);
create index if not exists kid_weekend_items_category_idx on public.kid_weekend_items (category_id);

drop trigger if exists touch_row on public.kid_weekend_items;
create trigger touch_row before insert or update on public.kid_weekend_items for each row execute function public.touch_row();
alter table public.kid_weekend_items enable row level security;
revoke all on public.kid_weekend_items from anon;
drop policy if exists "members only" on public.kid_weekend_items;
create policy "members only" on public.kid_weekend_items for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));
