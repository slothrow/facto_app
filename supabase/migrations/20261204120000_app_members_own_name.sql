-- (PROMPTS_20) 내 이름을 앱에서 고칠 수 있게: 내 행의 display_name 한 칸만 수정 허용. 역할(role)은 앱에서 못 바꾼다. 추가형(권한·정책 추가).
grant update (display_name) on public.app_members to authenticated;
drop policy if exists "update own name" on public.app_members;
create policy "update own name" on public.app_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
