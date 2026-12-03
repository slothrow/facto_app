// 일정 넣기·고치기 시트의 계산(순수 함수). 화면(EntrySheet)과 분리해 테스트한다.
import { toMinutes } from '../../engine/classTime.ts';
import { BLOCK_SHORT_MAX, canPlaceKid, charCount, clipChars, itemsOfBlock, makeItem, type KidPlacement } from '../../engine/harin/index.ts';
import { newId, type KidBlockItemRow, type KidBlockRow, type KidCategoryRow, type KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { makeBlock } from './harinModel.ts';

export interface EntryForm {
  category: KidCategoryRow;
  activityId: string | null;
  /** 원래 이름(길어도 됨). 비면 학원·종류 이름 */
  title: string;
  /** 칸에 보일 이름(5자). 이름이 5자 이하면 안 쓴다 */
  shortName: string;
  /** 이 일정에 넣을 숙제 id */
  homeworkIds: string[];
  /** 숙제별 메모(숙제 id → 글). 비면 메모 없음 */
  memos?: Record<string, string>;
  /** 넣을 요일(여러 개) */
  days: number[];
  start: string;
  end: string;
}

type Limit = { start: number; end: number };

/** 칸 안에 보일 이름 규칙: 5자 이하면 이름 그대로, 길면 짧은 이름(없으면 앞 5자) */
export function shortNameOf(title: string, shortName: string): string | null {
  const t = title.trim();
  if (!t || charCount(t) <= BLOCK_SHORT_MAX) return null;
  return clipChars(shortName.trim() || t, BLOCK_SHORT_MAX);
}

/** 요일마다 이 시간에 놓을 수 있는지(자기 자신은 빼고 본다) */
export function checkDays(opts: { blocks: KidBlockRow[]; ignoreId?: string; days: number[]; start: string; end: string; limit: Limit }): { day: number; placement: KidPlacement }[] {
  const others = opts.blocks.filter((b) => b.id !== opts.ignoreId);
  return opts.days.map((day) => ({ day, placement: canPlaceKid(others, { id: opts.ignoreId ?? '', startTime: opts.start, endTime: opts.end }, day, opts.start, opts.end, opts.limit) }));
}

/** 숙제를 넣은 일정의 기본 길이: 숙제 시간 합(10분 올림, 30~120분) */
export function lengthForHomeworks(homeworks: KidHomeworkRow[], fallback: number): number {
  const sum = homeworks.reduce((m, h) => m + (h.minutes ?? 0), 0);
  return sum > 0 ? Math.min(120, Math.max(30, Math.ceil(sum / 10) * 10)) : fallback;
}

const itemsFor = (blockId: string, homeworks: KidHomeworkRow[], base: KidBlockItemRow[] = [], memos: Record<string, string> = {}) => {
  const made = [...base];
  for (const h of homeworks) {
    const it = makeItem(blockId, made, { title: h.name, minutes: h.minutes, homeworkId: h.id, memo: memos[h.id] });
    if (it) made.push(it);
  }
  return made.slice(base.length);
};

/** 새 일정: 고른 요일마다 블록 하나씩(겹치는 요일은 건너뜀) */
export function applyNewEntry(opts: { timetableId: string; blocks: KidBlockRow[]; items: KidBlockItemRow[]; form: EntryForm; homeworks: KidHomeworkRow[]; limit: Limit }) {
  const { form, homeworks } = opts;
  const chosen = homeworks.filter((h) => form.homeworkIds.includes(h.id));
  let blocks = opts.blocks;
  let items = opts.items;
  const added: number[] = [];
  const skipped: { day: number; reason: string }[] = [];
  for (const day of [...form.days].sort((a, b) => a - b)) {
    const b = makeBlock({ timetableId: opts.timetableId, weekday: day, startTime: form.start, endTime: form.end, category: form.category, activityId: form.activityId, title: form.title });
    b.shortName = shortNameOf(form.title, form.shortName);
    const p = canPlaceKid(blocks, b, day, form.start, form.end, opts.limit);
    if (!p.ok) {
      skipped.push({ day, reason: p.reason });
      continue;
    }
    blocks = [...blocks, b];
    items = [...items, ...itemsFor(b.id, chosen, [], form.memos)];
    added.push(day);
  }
  return { blocks, items, added, skipped };
}

/** 일정 고치기: 이 블록을 바꾸고, 더 고른 요일에는 복사한다 */
export function applyEditEntry(opts: { block: KidBlockRow; blocks: KidBlockRow[]; items: KidBlockItemRow[]; form: EntryForm; homeworks: KidHomeworkRow[]; limit: Limit }):
  | { ok: false; reason: string }
  | { ok: true; blocks: KidBlockRow[]; items: KidBlockItemRow[]; copied: number[]; skipped: { day: number; reason: string }[] } {
  const { block, form, homeworks } = opts;
  const p = canPlaceKid(opts.blocks, block, block.weekday, form.start, form.end, opts.limit);
  if (!p.ok) return { ok: false, reason: p.reason };
  const next: KidBlockRow = {
    ...block,
    categoryId: form.category.id,
    activityId: form.category.isActivity ? form.activityId : null,
    title: form.title.trim() || null,
    shortName: shortNameOf(form.title, form.shortName),
    startTime: form.start,
    endTime: form.end,
  };
  const chosen = homeworks.filter((h) => form.homeworkIds.includes(h.id));
  const mine = itemsOfBlock(opts.items, block.id);
  // 숙제 연결 할 일은 고른 숙제와 맞추고, 직접 적은 할 일은 그대로 둔다
  const keep = mine.filter((i) => !i.homeworkId || form.homeworkIds.includes(i.homeworkId));
  const have = new Set(keep.map((i) => i.homeworkId).filter(Boolean));
  const add = itemsFor(block.id, chosen.filter((h) => !have.has(h.id)), keep, form.memos);
  const memoOf = (i: KidBlockItemRow) => (i.homeworkId && form.memos && i.homeworkId in form.memos ? form.memos[i.homeworkId].trim().slice(0, 60) || null : (i.memo ?? null));
  const mineNext = [...keep, ...add].map((i, k) => ({ ...i, sort: k + 1, memo: memoOf(i) }));
  let blocks = opts.blocks.map((b) => (b.id === block.id ? next : b));
  let items = [...opts.items.filter((i) => i.blockId !== block.id), ...mineNext];
  const copied: number[] = [];
  const skipped: { day: number; reason: string }[] = [];
  for (const day of form.days.filter((d) => d !== block.weekday).sort((a, b) => a - b)) {
    const copy: KidBlockRow = { ...next, id: newId(), weekday: day };
    const q = canPlaceKid(blocks, copy, day, copy.startTime, copy.endTime, opts.limit);
    if (!q.ok) {
      skipped.push({ day, reason: q.reason });
      continue;
    }
    blocks = [...blocks, copy];
    items = [...items, ...mineNext.map((i, k) => ({ ...i, id: newId(), blockId: copy.id, sort: k + 1 }))];
    copied.push(day);
  }
  return { ok: true, blocks, items, copied, skipped };
}

/** 시작을 바꿔도 길이를 유지한 끝 시각(분) */
export const shiftEnd = (oldStart: string, oldEnd: string, newStart: number) => newStart + (toMinutes(oldEnd) - toMinutes(oldStart));
