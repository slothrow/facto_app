-- 5단계(SPEC_home 2.5): 대기자 희망 시작 시기('YYYY-MM', 비우면 언제든).
-- 추가만 한다. 기존 대기자는 null(항상 빈자리 매칭에 포함).

alter table public.waitlist
  add column if not exists wish_start_month text null check (wish_start_month is null or wish_start_month ~ '^\d{4}-(0[1-9]|1[0-2])$');
