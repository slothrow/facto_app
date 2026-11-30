// 토·일 칸에 보여 줄 줄 목록(항목 + 그날 숙제). 화면(WeekendBox)과 이미지(HarinPoster)가 같은 목록을 쓴다.
import { homeworkMemoOn, homeworksForDate, weekendItemsOf, weekendWhen } from '../../engine/harin/index.ts';
import type { KidCategoryRow, KidHomeworkCheckRow, KidHomeworkRow, KidWeekendItemRow } from '../../storage/rosterTypes.ts';

export interface WeekendEntry {
  key: string;
  kind: 'item' | 'homework';
  emoji: string;
  title: string;
  /** "2:00 · 60분" 같은 시간 설명(없으면 빈 글자) */
  when: string;
  memo: string | null;
  color: string;
  done: boolean;
  item?: KidWeekendItemRow;
}

/** 토(6)·일(7) 하루의 줄: 항목(시간순) 다음에 그날 숙제 */
export function weekendEntries(opts: {
  timetableId: string;
  day: 6 | 7;
  date: string;
  items: KidWeekendItemRow[];
  categories: KidCategoryRow[];
  homeworks: KidHomeworkRow[];
  checks: KidHomeworkCheckRow[];
}): WeekendEntry[] {
  const { timetableId, day, date, items, categories, homeworks, checks } = opts;
  const out: WeekendEntry[] = weekendItemsOf(items, timetableId, day).map((i) => {
    const c = categories.find((x) => x.id === i.categoryId);
    return { key: i.id, kind: 'item', emoji: c?.emoji ?? '', title: i.title, when: weekendWhen(i), memo: i.memo, color: c?.color ?? '#e9d5ff', done: false, item: i };
  });
  for (const h of homeworksForDate(date, homeworks)) {
    out.push({
      key: `hw-${h.id}`,
      kind: 'homework',
      emoji: h.emoji,
      title: h.name,
      when: h.minutes ? `${h.minutes}분` : '',
      memo: homeworkMemoOn(h, date),
      color: '#bae6fd',
      done: checks.some((c) => c.date === date && c.homeworkId === h.id),
    });
  }
  return out;
}
