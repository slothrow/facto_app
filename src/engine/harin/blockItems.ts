// 하린 시간표 블록 안 "여기서 할 일"(도서관 등) 순수 함수(SPEC_harin 18장). 화면·DB와 분리.
import { newId, type KidBlockItemRow, type KidBlockRow, type KidHomeworkCheckRow, type RosterChange } from '../../storage/rosterTypes.ts';
import { toMinutes } from '../classTime.ts';

/** 블록의 할 일(순서대로) */
export const itemsOfBlock = (items: KidBlockItemRow[], blockId: string) =>
  items.filter((i) => i.blockId === blockId).sort((a, b) => a.sort - b.sort);

/** 시간(분)이 있는 항목의 합계 */
export const itemsTotalMinutes = (items: Pick<KidBlockItemRow, 'minutes'>[]) => items.reduce((sum, i) => sum + (i.minutes ?? 0), 0);

const blockMinutes = (b: Pick<KidBlockRow, 'startTime' | 'endTime'>) => toMinutes(b.endTime) - toMinutes(b.startTime);

/** 할 일 시간 합계가 블록 길이보다 긴지(블록 모서리 경고 점) */
export const itemsOverBlock = (items: Pick<KidBlockItemRow, 'minutes'>[], block: Pick<KidBlockRow, 'startTime' | 'endTime'>) =>
  itemsTotalMinutes(items) > blockMinutes(block);

/** 분 → "1시간 30분" / "1시간" / "45분" */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

/** 좁은 블록용 요약: "할 일 3개 · 70분"(시간이 하나도 없으면 "할 일 3개") */
export function itemsSummary(items: Pick<KidBlockItemRow, 'minutes'>[]): string {
  const total = itemsTotalMinutes(items);
  return total > 0 ? `할 일 ${items.length}개 · ${total}분` : `할 일 ${items.length}개`;
}

/** 다음 항목의 sort(맨 아래) */
export const nextItemSort = (items: Pick<KidBlockItemRow, 'sort'>[]) => items.reduce((m, i) => Math.max(m, i.sort), 0) + 1;

/** 새 항목. 제목이 비면 null */
export function makeItem(
  blockId: string,
  existing: Pick<KidBlockItemRow, 'sort'>[],
  input: { title: string; minutes: number | null; homeworkId?: string | null; memo?: string | null },
): KidBlockItemRow | null {
  const title = input.title.trim().slice(0, 60);
  if (!title) return null;
  return { id: newId(), blockId, homeworkId: input.homeworkId ?? null, title, minutes: input.minutes, sort: nextItemSort(existing), memo: input.memo?.trim().slice(0, 60) || null };
}

/** 두 블록이 "같은 블록"인지: 같은 시간·종류·학원·이름(요일만 다름) */
export const isSameBlock = (a: KidBlockRow, b: KidBlockRow) =>
  a.startTime === b.startTime && a.endTime === b.endTime && a.categoryId === b.categoryId && a.activityId === b.activityId && (a.title ?? '') === (b.title ?? '');

/** 다른 요일에 있는 같은 블록들(복사 대상 후보). 요일 순 */
export const matchingBlocks = (blocks: KidBlockRow[], src: KidBlockRow) =>
  blocks.filter((b) => b.id !== src.id && b.timetableId === src.timetableId && b.weekday !== src.weekday && isSameBlock(b, src)).sort((a, b) => a.weekday - b.weekday);

/**
 * 한 블록의 할 일 목록을 다른 요일의 같은 블록들에 복사한다.
 * 받는 블록의 기존 할 일은 지우고 새 id로 같은 목록을 넣는다. 그 요일에 같은 블록이 없으면 건너뛴다.
 */
export function copyItemsToDays(
  blocks: KidBlockRow[],
  items: KidBlockItemRow[],
  src: KidBlockRow,
  weekdays: number[],
): { change: RosterChange; applied: number[]; skipped: number[] } {
  const srcItems = itemsOfBlock(items, src.id);
  const targets = matchingBlocks(blocks, src);
  const upsert: KidBlockItemRow[] = [];
  const remove: KidBlockItemRow[] = [];
  const applied: number[] = [];
  const skipped: number[] = [];
  for (const wd of weekdays) {
    if (wd === src.weekday) continue;
    const target = targets.find((b) => b.weekday === wd);
    if (!target) {
      skipped.push(wd);
      continue;
    }
    remove.push(...itemsOfBlock(items, target.id));
    upsert.push(...srcItems.map((i) => ({ ...i, id: newId(), blockId: target.id })));
    applied.push(wd);
  }
  return { change: { upsert: { kidBlockItems: upsert }, remove: { kidBlockItems: remove } }, applied, skipped };
}

/** 블록을 지울 때 함께 지울 할 일(DB는 자동으로 지우지만 화면 데이터도 맞춘다) */
export const itemsOfBlocks = (items: KidBlockItemRow[], blocks: Pick<KidBlockRow, 'id'>[]) => {
  const ids = new Set(blocks.map((b) => b.id));
  return items.filter((i) => ids.has(i.blockId));
};

/** 연결된 숙제를 그날 체크했는지(오늘의 숙제와 같은 체크 기록을 쓴다). 직접 입력한 항목은 체크가 없으므로 false */
export const itemDone = (item: Pick<KidBlockItemRow, 'homeworkId'>, date: string, checks: KidHomeworkCheckRow[]) =>
  Boolean(item.homeworkId) && checks.some((c) => c.date === date && c.homeworkId === item.homeworkId);
