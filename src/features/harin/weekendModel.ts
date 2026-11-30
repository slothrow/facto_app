// 주말(토/일) 칸에 보여 줄 줄 목록(항목 + 숙제). 화면(WeekendBoard)과 이미지(HarinPoster)가 같은 목록을 쓴다.
import { homeworkAppliesOn, homeworkMemoOn, weekendItemsOf, weekendWhen } from '../../engine/harin/index.ts';
import type { KidCategoryRow, KidHomeworkCheckRow, KidHomeworkRow, KidWeekendItemRow } from '../../storage/rosterTypes.ts';

export interface WeekendEntry {
  key: string;
  kind: 'item' | 'homework';
  emoji: string;
  title: string;
  /** "토" / "일" / "토·일" */
  dayLabel: string;
  /** "2:00 · 60분" 같은 시간 설명(없으면 빈 글자) */
  when: string;
  memo: string | null;
  color: string;
  done: boolean;
  /** 직접 적은 항목(고치기용) */
  item?: KidWeekendItemRow;
  /** 숙제 줄이면 그 숙제, 체크할 날짜(해당 날짜 중 첫째) */
  homework?: KidHomeworkRow;
  date?: string;
}

const HW_COLOR = '#bae6fd';

/**
 * 주말 한 칸의 줄: 토 항목 → 일 항목(각각 시간순) 다음에 토·일 숙제.
 * 숙제 줄은 하는 날이 토·일 둘 다면 한 줄로 합치고("토·일"), 숙제를 골라 넣은 항목(homeworkId)과 겹치면 한 번만 보여 준다.
 */
export function weekendEntries(opts: {
  timetableId: string;
  satDate: string;
  sunDate: string;
  items: KidWeekendItemRow[];
  categories: KidCategoryRow[];
  homeworks: KidHomeworkRow[];
  checks: KidHomeworkCheckRow[];
}): WeekendEntry[] {
  const { timetableId, satDate, sunDate, items, categories, homeworks, checks } = opts;
  const dates = { 6: satDate, 7: sunDate } as const;
  const label = (d: number) => (d === 6 ? '토' : '일');
  const isDone = (date: string, id: string) => checks.some((c) => c.date === date && c.homeworkId === id);
  const out: WeekendEntry[] = [];
  const linked = new Set<string>(); // `${요일}|${숙제 id}`
  for (const day of [6, 7] as const) {
    for (const i of weekendItemsOf(items, timetableId, day)) {
      const hw = i.homeworkId ? homeworks.find((h) => h.id === i.homeworkId) : undefined;
      if (hw) {
        linked.add(`${day}|${hw.id}`);
        out.push({
          key: i.id, kind: 'homework', emoji: hw.emoji, title: hw.name, dayLabel: label(day), when: weekendWhen({ startTime: i.startTime, minutes: i.minutes ?? hw.minutes }),
          memo: homeworkMemoOn(hw, dates[day]) ?? i.memo, color: HW_COLOR, done: isDone(dates[day], hw.id), item: i, homework: hw, date: dates[day],
        });
        continue;
      }
      const c = categories.find((x) => x.id === i.categoryId);
      out.push({ key: i.id, kind: 'item', emoji: c?.emoji ?? '', title: i.title, dayLabel: label(day), when: weekendWhen(i), memo: i.memo, color: c?.color ?? '#e9d5ff', done: false, item: i });
    }
  }
  for (const h of homeworks.filter((x) => x.active).sort((a, b) => a.sort - b.sort)) {
    const days = ([6, 7] as const).filter((d) => homeworkAppliesOn(h, dates[d]) && !linked.has(`${d}|${h.id}`));
    if (days.length === 0) continue;
    const memos = days.map((d) => homeworkMemoOn(h, dates[d]));
    const same = memos.every((m) => m === memos[0]);
    const memo = same ? memos[0] : days.map((d, k) => (memos[k] ? `${label(d)} ${memos[k]}` : '')).filter(Boolean).join(' · ') || null;
    out.push({
      key: `hw-${h.id}`, kind: 'homework', emoji: h.emoji, title: h.name, dayLabel: days.map(label).join('·'), when: h.minutes ? `${h.minutes}분` : '', memo, color: HW_COLOR,
      done: days.every((d) => isDone(dates[d], h.id)), homework: h, date: dates[days.find((d) => !isDone(dates[d], h.id)) ?? days[0]],
    });
  }
  return out;
}
