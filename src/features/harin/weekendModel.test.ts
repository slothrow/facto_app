import { describe, expect, it } from 'vitest';
import type { KidHomeworkRow, KidWeekendItemRow } from '../../storage/rosterTypes.ts';
import { hiddenWeekendCount, weekendCards, weekendVisible } from './weekendModel.ts';

const hw = (id: string, weekdays: number[], minutes: number | null = 20, shortName: string | null = null): KidHomeworkRow => ({
  id, name: `숙제이름${id}`, subject: 'math', emoji: '', minutes, memo: null, active: true, weekdays, specificDates: [], dayMemos: {}, activityId: null, sort: Number(id.charCodeAt(0)), shortName,
});
const wi = (id: string, day: 6 | 7, homeworkId: string | null, minutes: number | null = null): KidWeekendItemRow => ({ id, timetableId: 't', day, categoryId: 'c', title: id, startTime: null, minutes, memo: null, sort: 1, homeworkId });

// 2026-12-05 토, 12-06 일
const base = { timetableId: 't', satDate: '2026-12-05', sunDate: '2026-12-06' };

describe('주말 숙제 칸', () => {
  it('토·일 칸에서 직접 넣은 숙제만 칩으로 보인다(하는 날로는 자동 표시 안 함)', () => {
    const hws = [hw('a', [6]), hw('b', [6, 7]), hw('c', [])];
    const [sat, sun] = weekendCards({ ...base, items: [wi('x', 6, 'b'), wi('y', 7, 'c'), wi('z', 7, 'c')], homeworks: hws });
    expect(sat.chips.map((c) => c.homework.id)).toEqual(['b']);
    expect(sun.chips.map((c) => c.homework.id)).toEqual(['c']);
    expect(sat.total).toBe(20);
  });
  it('이름은 짧은 이름(없으면 앞 4자)', () => {
    const [sat] = weekendCards({ ...base, items: [wi('x', 6, 'a'), wi('y', 6, 'b')], homeworks: [hw('a', [], 20, '수학'), hw('b', [])] });
    expect(sat.chips.map((c) => c.name)).toEqual(['수학', '숙제이름']);
  });
  it('숙제가 아닌 예전 항목은 숨기고 개수만 센다', () => {
    const items = [wi('x', 6, null), wi('y', 7, 'a')];
    expect(hiddenWeekendCount(items, 't')).toBe(1);
    const [sat] = weekendCards({ ...base, items, homeworks: [hw('a', [])] });
    expect(sat.chips).toHaveLength(0);
  });
  it('6개까지, 넘으면 5개 + "+N개"', () => {
    expect(weekendVisible([1, 2, 3, 4, 5, 6])).toEqual({ shown: [1, 2, 3, 4, 5, 6], more: 0 });
    expect(weekendVisible([1, 2, 3, 4, 5, 6, 7])).toEqual({ shown: [1, 2, 3, 4, 5], more: 2 });
  });
});
