-- (PROMPTS_18) 앱개선 탭: 요청에 종류·상태를 더하고, 대화(답글) 표를 새로 만든다. 추가형만. 삭제·DROP 없음.

-- 1) 요청 종류(선생님 요청 / 개발자 제안)와 상태(진행 중 / 확인해 주세요 / 끝)
alter table public.dev_requests add column if not exists kind text not null default 'request';
alter table public.dev_requests add column if not exists status text not null default 'open';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'dev_requests_kind_check') then
    alter table public.dev_requests add constraint dev_requests_kind_check check (kind in ('request', 'proposal'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dev_requests_status_check') then
    alter table public.dev_requests add constraint dev_requests_status_check check (status in ('open', 'check', 'done'));
  end if;
end $$;
-- 예전에 완료한 것은 "끝"으로
update public.dev_requests set status = 'done' where done = true and status <> 'done';

-- 2) 대화(답글)
create table if not exists public.dev_request_comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.dev_requests (id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  marks_done boolean not null default false,
  created_by uuid default auth.uid(),
  author_role text not null default 'teacher' check (author_role in ('teacher', 'developer')),
  author_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists dev_request_comments_request_idx on public.dev_request_comments (request_id);

drop trigger if exists touch_row on public.dev_request_comments;
create trigger touch_row before insert or update on public.dev_request_comments for each row execute function public.touch_row();
alter table public.dev_request_comments enable row level security;
revoke all on public.dev_request_comments from anon;
drop policy if exists "members only" on public.dev_request_comments;
create policy "members only" on public.dev_request_comments for all to authenticated
  using ((select private.is_member())) with check ((select private.is_member()));

-- 3) 백업 복원: 새 칸과 대화까지. 요청을 지우면 대화도 같이 지워지므로, 대화는 백업(없으면 지금 것)으로 다시 넣는다
create or replace function public.replace_dev_requests(p_data jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_comments jsonb;
begin
  if not (p_data ? 'dev_requests') then
    return;
  end if;
  v_comments := coalesce(p_data -> 'dev_request_comments', (select jsonb_agg(to_jsonb(c)) from public.dev_request_comments c), '[]'::jsonb);
  delete from public.dev_requests where true;
  insert into public.dev_requests (id, text, done, done_at, sort, created_by, created_at, kind, status)
  select id, text, coalesce(done, false), done_at, coalesce(sort, 0), created_by, coalesce(created_at, now()),
         coalesce(kind, 'request'), coalesce(status, case when coalesce(done, false) then 'done' else 'open' end)
  from jsonb_populate_recordset(null::public.dev_requests, p_data -> 'dev_requests');
  insert into public.dev_request_comments (id, request_id, body, marks_done, created_by, author_role, author_name, created_at)
  select c.id, c.request_id, c.body, coalesce(c.marks_done, false), c.created_by, coalesce(c.author_role, 'teacher'), c.author_name, coalesce(c.created_at, now())
  from jsonb_populate_recordset(null::public.dev_request_comments, v_comments) c
  where c.request_id in (select x.id from public.dev_requests x);
end;
$$;

revoke all on function public.replace_dev_requests(jsonb) from public, anon;
grant execute on function public.replace_dev_requests(jsonb) to authenticated;
