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
