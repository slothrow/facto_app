// 하린이 숙제 순수 함수(SPEC_harin 15장). 날짜 → 그날 해야 할 숙제. 화면·DB와 분리.
import { addDays, weekdayOf } from '../dates.ts';
import type { KidBlockRow, KidHomeworkCheckRow, KidHomeworkRow, KidSubject } from '../../storage/rosterTypes.ts';

export const HOMEWORK_SUBJECTS: { id: KidSubject; label: string; emoji: string }[] = [
  { id: 'korean', label: '국어', emoji: '📖' },
  { id: 'english', label: '영어', emoji: '🔤' },
  { id: 'math', label: '수학', emoji: '➕' },
  { id: 'reading', label: '독서', emoji: '📚' },
  { id: 'other', label: '기타', emoji: '⭐' },
];
export const subjectOf = (id: KidSubject) => HOMEWORK_SUBJECTS.find((s) => s.id === id) ?? HOMEWORK_SUBJECTS[4];

/** 'YYYY-MM-DD' → 1(월)~5(금), 주말이면 null */
export function workdayOf(date: string): number | null {
  const d = weekdayOf(date);
  return d >= 1 && d <= 5 ? d : null;
}

/** 'YYYY-MM-DD' → 1(월)~7(일) */
export const dayNoOf = (date: string): number => weekdayOf(date) || 7;

/** 직전 평일(월요일이면 금요일). 주말 날짜는 null */
export function previousWorkday(date: string): string | null {
  const wd = workdayOf(date);
  if (wd === null) return null;
  return addDays(date, wd === 1 ? -3 : -1);
}

/** 그날 또는 그 뒤 첫 평일(토·일이면 다음 월요일). "오늘의 숙제" 카드가 보여 줄 날짜 */
export function nextWorkdayOnOrAfter(date: string): string {
  const wd = weekdayOf(date);
  return wd === 6 ? addDays(date, 2) : wd === 0 ? addDays(date, 1) : date;
}

type BlockLike = Pick<KidBlockRow, 'weekday' | 'activityId'>;

/** 그 학원 블록이 있는 요일들(대표 시간표 기준). 예전 학원 숙제를 옮길 때만 쓴다 */
export function academyDays(blocks: BlockLike[], activityId: string): number[] {
  return [...new Set(blocks.filter((b) => b.activityId === activityId).map((b) => b.weekday))].sort((a, b) => a - b);
}

/** 숙제 하나가 그 날짜에 해당하는지(사용 여부는 보지 않는다). 요일 반복 또는 특정 날짜 중 하나라도 맞으면 */
export function homeworkAppliesOn(hw: Pick<KidHomeworkRow, 'weekdays' | 'specificDates'>, date: string): boolean {
  if ((hw.specificDates ?? []).includes(date)) return true;
  return (hw.weekdays ?? []).includes(dayNoOf(date));
}

/** 그 날짜에 보여 줄 숙제 메모(그 날짜 메모 → 그 요일 메모). 없으면 null */
export function homeworkMemoOn(hw: Pick<KidHomeworkRow, 'dayMemos'>, date: string): string | null {
  const memos = hw.dayMemos ?? {};
  const m = (memos[date] ?? memos[String(dayNoOf(date))] ?? '').trim();
  return m || null;
}

/**
 * 그 날짜에 해야 할 숙제(사용 중인 것만, 숙제 순서대로). 주말도 포함한다.
 */
export function homeworksForDate(date: string, homeworks: KidHomeworkRow[]): KidHomeworkRow[] {
  return homeworks
    .filter((h) => h.active && homeworkAppliesOn(h, date))
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'ko'));
}

export const isHomeworkDone = (checks: KidHomeworkCheckRow[], date: string, homeworkId: string) =>
  checks.some((c) => c.date === date && c.homeworkId === homeworkId);

/** 어제(직전 평일)에 못 한 숙제. date가 주말이면 빈 목록 */
export function missedHomeworks(
  date: string,
  homeworks: KidHomeworkRow[],
  checks: KidHomeworkCheckRow[],
): { date: string; homeworks: KidHomeworkRow[] } {
  const prev = previousWorkday(date);
  if (!prev) return { date: '', homeworks: [] };
  return {
    date: prev,
    homeworks: homeworksForDate(prev, homeworks).filter((h) => !isHomeworkDone(checks, prev, h.id)),
  };
}

/** 어떤 날짜가 든 주의 월~금 날짜(일요일은 그 전 주로 본다) */
export function weekDates(anyDateInWeek: string): string[] {
  const wd = weekdayOf(anyDateInWeek);
  const monday = addDays(anyDateInWeek, wd === 0 ? -6 : 1 - wd);
  return [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
}

/** 이번 주 월~금 날짜. 토·일이면 곧 시작할 다음 주를 돌려준다(주말에 다음 주 숙제를 미리 확인) */
export function currentWeekDates(today: string): string[] {
  const wd = weekdayOf(today);
  return weekDates(wd === 6 ? addDays(today, 2) : wd === 0 ? addDays(today, 1) : today);
}

/** 월~일 7일 날짜(어떤 날짜가 든 주. 일요일은 그 전 주로 본다) */
export function fullWeekDates(anyDateInWeek: string): string[] {
  const wd = weekdayOf(anyDateInWeek);
  const monday = addDays(anyDateInWeek, wd === 0 ? -6 : 1 - wd);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));
}

const DAY_NAMES = ['', '월', '화', '수', '목', '금', '토', '일'];
const mdOf = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 숙제 목록 화면용: "하는 날" 한 줄 설명. 예: "매주 월·일 · 12/24" */
export function repeatLabel(hw: Pick<KidHomeworkRow, 'weekdays' | 'specificDates'>): string {
  const parts: string[] = [];
  const days = [...(hw.weekdays ?? [])].sort((a, b) => a - b);
  if (days.length) parts.push(`매주 ${days.map((d) => DAY_NAMES[d]).join('·')}`);
  const dates = [...(hw.specificDates ?? [])].sort();
  if (dates.length) parts.push(dates.map(mdOf).join(', '));
  return parts.length ? parts.join(' · ') : '하는 날 없음';
}

/**
 * 11단계 이전 모양(repeat_type·due_rule·due_date)의 숙제를 "하는 날"(요일·날짜)로 옮긴다. 이미 새 모양이면 그대로.
 * 학원 숙제는 대표 시간표(없으면 맨 위) 기준으로 계산되던 요일을 매주 반복 요일로 옮겨 보이는 결과가 바뀌지 않게 한다.
 * DB 마이그레이션(20261130000000)이 같은 계산을 한다.
 */
export function migrateLegacyHomeworks(
  rows: Record<string, unknown>[],
  timetables: { id: string; isMain: boolean; sort: number }[],
  blocks: BlockLike[] & { timetableId?: string }[],
): KidHomeworkRow[] {
  const sorted = [...timetables].sort((a, b) => a.sort - b.sort);
  const main = sorted.find((t) => t.isMain) ?? sorted[0];
  const mainBlocks = main ? (blocks as (BlockLike & { timetableId: string })[]).filter((b) => b.timetableId === main.id) : [];
  return rows.map((r) => {
    const h = { ...r } as Record<string, unknown>;
    if (h.specificDates === undefined && h.dayMemos === undefined) {
      const dueRule = h.dueRule as string | null | undefined;
      const type = h.repeatType as string | undefined;
      let weekdays = (h.weekdays as number[] | null) ?? null;
      let specificDates: string[] = [];
      if (type === 'academy' && h.activityId) {
        const set = new Set(academyDays(mainBlocks, h.activityId as string).map((d) => (dueRule === 'same_day' ? d : d === 1 ? 5 : d - 1)));
        weekdays = [...set].sort((a, b) => a - b);
      } else if (type === 'once' && h.dueDate) {
        specificDates = [h.dueDate as string];
        weekdays = [];
      }
      h.weekdays = weekdays ?? [];
      h.specificDates = specificDates;
      h.dayMemos = {};
    }
    delete h.repeatType;
    delete h.dueRule;
    delete h.dueDate;
    return h as unknown as KidHomeworkRow;
  });
}
