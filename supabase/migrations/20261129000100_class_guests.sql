-- 44단계(PROMPTS_9): 결석 보강 — 다른 반에 보강으로 오는 아이를 그날 그 반 명단·브리핑 목록에 넣는다.
-- 표 추가만 한다. 기존 데이터는 건드리지 않는다.

create table if not exists public.class_guests (
  date date not null,
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (date, class_id, student_id)
);
create index if not exists class_guests_student_idx on public.class_guests (student_id);
create index if not exists class_guests_class_idx on public.class_guests (class_id);

drop trigger if exists touch_row on public.class_guests;
create trigger touch_row before insert or update on public.class_guests for each row execute function public.touch_row();
alter table public.class_guests enable row level security;
revoke all on public.class_guests from anon;
drop policy if exists "members only" on public.class_guests;
create policy "members only" on public.class_guests for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));

-- 백업 복원(replace_roster 뒤에 앱이 이어서 부른다). 반·학생이 바뀌며 함께 지워졌을 수 있으므로 다시 넣는다.
-- 예전 백업(항목 없음)이면 그대로 둔다
create or replace function public.replace_class_guests(p_data jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (p_data ? 'class_guests') then
    return;
  end if;
  delete from public.class_guests where true;
  insert into public.class_guests (date, class_id, student_id)
  select g.date, g.class_id, g.student_id
  from jsonb_populate_recordset(null::public.class_guests, p_data -> 'class_guests') g
  where g.class_id in (select c.id from public.classes c) and g.student_id in (select s.id from public.students s);
end;
$$;

revoke all on function public.replace_class_guests(jsonb) from public, anon;
grant execute on function public.replace_class_guests(jsonb) to authenticated;
