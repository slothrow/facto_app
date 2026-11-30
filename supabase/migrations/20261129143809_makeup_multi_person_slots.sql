-- 토요 보강 다인원(PROMPTS_9 43단계). 파일 이름·묶음은 DB 이력(list_migrations)에 맞췄다.
-- 2) 토요 보강: 한 타임에 여러 명. 같은 학생이 같은 날 같은 타임에 두 번 들어가는 것만 막는다
alter table public.makeup_bookings drop constraint if exists makeup_bookings_date_start_time_key;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'makeup_bookings_student_date_time_key') then
    alter table public.makeup_bookings add constraint makeup_bookings_student_date_time_key unique (student_id, date, start_time);
  end if;
end;
$$;
