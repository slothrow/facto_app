import { describe, expect, it } from 'vitest';
import type { KidBlockItemRow, KidBlockRow } from '../../storage/rosterTypes.ts';
import { applyChange, emptyRoster } from '../../storage/rosterTypes.ts';
import {
  copyItemsToDays,
  formatMinutes,
  itemDone,
  itemsOfBlock,
  itemsOverBlock,
  itemsSummary,
  itemsTotalMinutes,
  makeItem,
  matchingBlocks,
} from './blockItems.ts';

let n = 0;
const blk = (weekday: number, over: Partial<KidBlockRow> = {}): KidBlockRow => ({
  id: `b${++n}`,
  timetableId: 't1',
  weekday,
  startTime: '16:00',
  endTime: '17:30',
  categoryId: 'lib',
  activityId: null,
  title: '도서관',
  memo: null,
  travelBeforeOverride: null,
  travelAfterOverride: null,
  ...over,
});
const item = (blockId: string, title: string, minutes: number | null, sort: number, over: Partial<KidBlockItemRow> = {}): KidBlockItemRow => ({
  id: `i${++n}`,
  blockId,
  homeworkId: null,
  title,
  minutes,
  sort,
  ...over,
});

describe('블록 안 할 일', () => {
  it('합계·요약·경고: 20+20+30=70분, 90분 블록이면 넘지 않고 60분 블록이면 넘는다', () => {
    const b = blk(1);
    const items = [item(b.id, '수학 기탄', 20, 1), item(b.id, '국어 빠작', 20, 2), item(b.id, '단꿈e', 30, 3)];
    expect(itemsTotalMinutes(items)).toBe(70);
    expect(itemsSummary(items)).toBe('할 일 3개 · 70분');
    expect(itemsOverBlock(items, b)).toBe(false); // 16:00~17:30 = 90분
    expect(itemsOverBlock(items, { startTime: '16:00', endTime: '17:00' })).toBe(true);
  });

  it('시간이 없는 항목은 합계에서 빠지고, 시간이 하나도 없으면 개수만 요약', () => {
    expect(itemsTotalMinutes([{ minutes: null }, { minutes: 15 }])).toBe(15);
    expect(itemsSummary([{ minutes: null }, { minutes: null }])).toBe('할 일 2개');
  });

  it('블록의 항목만 순서대로', () => {
    const items = [item('x', 'b', 10, 2), item('y', '다른 블록', 10, 1), item('x', 'a', 10, 1)];
    expect(itemsOfBlock(items, 'x').map((i) => i.title)).toEqual(['a', 'b']);
  });

  it('새 항목은 맨 아래, 빈 제목은 null', () => {
    const existing = [{ sort: 3 }];
    expect(makeItem('b', existing, { title: '  책 읽기 ', minutes: 20 })).toMatchObject({ title: '책 읽기', minutes: 20, sort: 4, homeworkId: null });
    expect(makeItem('b', existing, { title: '  ', minutes: 20 })).toBeNull();
    expect(makeItem('b', [], { title: '연산', minutes: null, homeworkId: 'h1' })).toMatchObject({ homeworkId: 'h1', sort: 1 });
  });

  it('formatMinutes', () => {
    expect(formatMinutes(90)).toBe('1시간 30분');
    expect(formatMinutes(60)).toBe('1시간');
    expect(formatMinutes(45)).toBe('45분');
  });

  it('같은 블록(같은 시간·종류·이름)만 복사 후보가 된다', () => {
    const mon = blk(1);
    const tue = blk(2);
    const wedOther = blk(3, { startTime: '15:00' });
    const thuRenamed = blk(4, { title: '독서실' });
    expect(matchingBlocks([mon, tue, wedOther, thuRenamed], mon).map((b) => b.weekday)).toEqual([2]);
  });

  it('여러 요일에 한 번에 복사: 받는 블록의 기존 할 일은 바뀌고, 같은 블록이 없는 요일은 건너뛴다', () => {
    const mon = blk(1);
    const tue = blk(2);
    const wed = blk(3);
    const fri = blk(5, { startTime: '15:00' }); // 다른 시간 → 같은 블록 아님
    const blocks = [mon, tue, wed, fri];
    const items = [item(mon.id, '수학', 20, 1), item(mon.id, '국어', 20, 2), item(wed.id, '예전 할 일', 10, 1)];
    const r = copyItemsToDays(blocks, items, mon, [1, 2, 3, 5]);
    expect(r.applied).toEqual([2, 3]);
    expect(r.skipped).toEqual([5]);
    const roster = applyChange({ ...emptyRoster(), kidBlocks: blocks, kidBlockItems: items }, r.change);
    expect(itemsOfBlock(roster.kidBlockItems, tue.id).map((i) => i.title)).toEqual(['수학', '국어']);
    expect(itemsOfBlock(roster.kidBlockItems, wed.id).map((i) => i.title)).toEqual(['수학', '국어']);
    expect(itemsOfBlock(roster.kidBlockItems, mon.id)).toHaveLength(2);
    // 복사본은 새 id
    expect(new Set(roster.kidBlockItems.map((i) => i.id)).size).toBe(roster.kidBlockItems.length);
  });

  it('연결된 숙제의 체크가 블록 항목에도 반영된다(직접 입력은 체크 없음)', () => {
    const checks = [{ date: '2026-12-01', homeworkId: 'h1', doneAt: 'x' }];
    expect(itemDone({ homeworkId: 'h1' }, '2026-12-01', checks)).toBe(true);
    expect(itemDone({ homeworkId: 'h1' }, '2026-12-02', checks)).toBe(false);
    expect(itemDone({ homeworkId: null }, '2026-12-01', checks)).toBe(false);
  });
});
