// 주말 숙제 칸(토 | 일)의 칩 목록(PROMPTS_12 4장). 숙제만 보인다. 화면(WeekendBoard)과 이미지(HarinPoster)가 같은 목록을 쓴다.
// 숙제가 아닌 예전 주말 항목은 지우지 않고 숨긴다(hiddenCount로 개수만 알려 준다).
import { homeworkAppliesOn, homeworkShort, weekendItemsOf } from '../../engine/harin/index.ts';
import type { KidHomeworkRow, KidWeekendItemRow } from '../../storage/rosterTypes.ts';

export interface WeekendChip {
  key: string;
  homework: KidHomeworkRow;
  /** 칸에 보이는 짧은 이름 */
  name: string;
  minutes: number | null;
  /** 시간표에서 직접 골라 넣은 항목(빼기 가능). 없으면 "하는 날"로 자동 */
  item?: KidWeekendItemRow;
}

export interface WeekendCard {
  day: 6 | 7;
  date: string;
  chips: WeekendChip[];
  /** 숙제 합계(분) */
  total: number;
}

export function weekendCards(opts: { timetableId: string; satDate: string; sunDate: string; items: KidWeekendItemRow[]; homeworks: KidHomeworkRow[] }): WeekendCard[] {
  const { timetableId, items, homeworks } = opts;
  const dates = { 6: opts.satDate, 7: opts.sunDate } as const;
  return ([6, 7] as const).map((day) => {
    const chips: WeekendChip[] = [];
    const seen = new Set<string>();
    for (const i of weekendItemsOf(items, timetableId, day)) {
      const h = i.homeworkId ? homeworks.find((x) => x.id === i.homeworkId) : undefined;
      if (!h || seen.has(h.id)) continue;
      seen.add(h.id);
      chips.push({ key: i.id, homework: h, name: homeworkShort(h), minutes: i.minutes ?? h.minutes, item: i });
    }
    for (const h of [...homeworks].filter((x) => x.active).sort((a, b) => a.sort - b.sort)) {
      if (seen.has(h.id) || !homeworkAppliesOn(h, dates[day])) continue;
      seen.add(h.id);
      chips.push({ key: `hw-${day}-${h.id}`, homework: h, name: homeworkShort(h), minutes: h.minutes });
    }
    return { day, date: dates[day], chips, total: chips.reduce((m, c) => m + (c.minutes ?? 0), 0) };
  });
}

/** 숙제가 아니라서 칸에 안 보이는 예전 주말 항목 수(지우지 않고 숨김) */
export const hiddenWeekendCount = (items: KidWeekendItemRow[], timetableId: string) => items.filter((i) => i.timetableId === timetableId && !i.homeworkId).length;

/** 칩을 최대 max개(2열 × 3줄)까지: 넘으면 마지막 칸을 "+N개"로 */
export function weekendVisible<T>(chips: T[], max = 6): { shown: T[]; more: number } {
  if (chips.length <= max) return { shown: chips, more: 0 };
  const shown = chips.slice(0, max - 1);
  return { shown, more: chips.length - shown.length };
}
