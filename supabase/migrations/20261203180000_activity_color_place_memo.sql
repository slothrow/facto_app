-- (PROMPTS_14·15) 데이터 정리 UPDATE만. 삭제·DROP 없음.
-- 1) 학원 색: 새 팔레트 6색에 없는 색은, 지금 화면이 학원 순서대로 배정하던 값으로 한 번 저장한다. 팔레트에 있는(사용자가 고른) 색은 그대로.
with pal(i, bg) as (
  values (0, '#D7E8F8'), (1, '#CDEDE6'), (2, '#E2DDF7'), (3, '#FBDCD6'), (4, '#E3F0CF'), (5, '#F1E6CF')
),
ranked as (
  select id, color, (row_number() over (order by sort, id) - 1)::int as rn from public.kid_activities
)
update public.kid_activities a
set color = (select p.bg from pal p where p.i = r.rn % 6)
from ranked r
where a.id = r.id and upper(r.color) not in (select upper(bg) from pal);

-- 2) 학원 장소 → 메모로 합친다("장소 · 메모"), 장소 칸은 비운다(칸 삭제 없음)
update public.kid_activities
set memo = nullif(concat_ws(' · ', nullif(trim(place), ''), nullif(trim(memo), '')), ''),
    place = null
where place is not null and trim(place) <> '';
