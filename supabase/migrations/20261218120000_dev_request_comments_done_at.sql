-- (PROMPTS_31) 앱개선 답글에도 "고침(완료)" 표시를 남긴다. 추가형만: 칸 하나 추가 + 복원 함수 교체. 삭제·DROP 없음.
-- 기존 행·정책(members only)·트리거는 그대로 적용된다(칸만 늘어남).

alter table public.dev_request_comments add column if not exists done_at timestamptz;

-- 백업 복원: 답글의 done_at까지 같이 넣는다(없는 옛 백업은 null)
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
  insert into public.dev_request_comments (id, request_id, body, marks_done, created_by, author_role, author_name, created_at, done_at)
  select c.id, c.request_id, c.body, coalesce(c.marks_done, false), c.created_by, coalesce(c.author_role, 'teacher'), c.author_name, coalesce(c.created_at, now()), c.done_at
  from jsonb_populate_recordset(null::public.dev_request_comments, v_comments) c
  where c.request_id in (select x.id from public.dev_requests x);
end;
$$;

revoke all on function public.replace_dev_requests(jsonb) from public, anon;
grant execute on function public.replace_dev_requests(jsonb) to authenticated;
