// 하린 시간표 토·일 칸 순수 함수(SPEC_harin 22장). 화면·DB와 분리.
import { newId, type KidCategoryRow, type KidWeekendItemRow } from '../../storage/rosterTypes.ts';
import { shortTime, toMinutes } from '../classTime.ts';

export const WEEKEND_DAYS = [6, 7] as const;
export const WEEKEND_LABEL: Record<number, string> = { 6: '토', 7: '일' };

/** 그 시간표·요일의 항목: 시간이 있는 것은 시간순, 시간이 없는 것은 그 뒤에 입력 순서대로 */
export function weekendItemsOf(items: KidWeekendItemRow[], timetableId: string, day: number): KidWeekendItemRow[] {
  return items
    .filter((i) => i.timetableId === timetableId && i.day === day)
    .sort((a, b) => {
      const ta = a.startTime ? toMinutes(a.startTime) : Infinity;
      const tb = b.startTime ? toMinutes(b.startTime) : Infinity;
      return ta === tb ? a.sort - b.sort : ta - tb;
    });
}

const nextSort = (items: Pick<KidWeekendItemRow, 'sort'>[]) => items.reduce((m, i) => Math.max(m, i.sort), 0) + 1;

/** 새 항목. 이름이 비면 null */
export function makeWeekendItem(
  existing: KidWeekendItemRow[],
  input: { timetableId: string; day: 6 | 7; category: Pick<KidCategoryRow, 'id'>; title: string; startTime?: string | null; minutes?: number | null; memo?: string | null; homeworkId?: string | null },
): KidWeekendItemRow | null {
  const title = input.title.trim().slice(0, 60);
  if (!title) return null;
  return {
    id: newId(),
    timetableId: input.timetableId,
    day: input.day,
    categoryId: input.category.id,
    title,
    startTime: input.startTime || null,
    minutes: input.minutes ?? null,
    memo: input.memo?.trim().slice(0, 200) || null,
    homeworkId: input.homeworkId ?? null,
    sort: nextSort(existing.filter((i) => i.timetableId === input.timetableId && i.day === input.day)),
  };
}

/** 줄 설명: "2:00 · 60분" / "60분" / "" */
export function weekendWhen(i: Pick<KidWeekendItemRow, 'startTime' | 'minutes'>): string {
  const parts: string[] = [];
  if (i.startTime) parts.push(shortTime(i.startTime));
  if (i.minutes) parts.push(`${i.minutes}분`);
  return parts.join(' · ');
}

/** 시간표를 복제할 때 토·일 항목도 새 id로 복사 */
export const copyWeekendItems = (items: KidWeekendItemRow[], fromTimetableId: string, toTimetableId: string): KidWeekendItemRow[] =>
  items.filter((i) => i.timetableId === fromTimetableId).map((i) => ({ ...i, id: newId(), timetableId: toTimetableId }));
