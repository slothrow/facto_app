import { describe, expect, it } from 'vitest';
import type { KidCategoryRow, KidHomeworkRow, KidWeekendItemRow } from '../../storage/rosterTypes.ts';
import { weekendEntries } from './weekendModel.ts';

// 2026-12-05 = 토, 12-06 = 일
const SAT = '2026-12-05';
const SUN = '2026-12-06';
const cats: KidCategoryRow[] = [{ id: 'c1', name: '체험학습', color: '#c7d2fe', emoji: '🎒', isTravel: false, isActivity: false, defaultMinutes: 120, sort: 1 }];
const hw = (over: Partial<KidHomeworkRow>): KidHomeworkRow => ({
  id: 'h1', name: '영어 단어', subject: 'english', emoji: '🔤', minutes: 20, memo: null, active: true, weekdays: [], specificDates: [], dayMemos: {}, activityId: null, sort: 1, ...over,
});
const item = (over: Partial<KidWeekendItemRow>): KidWeekendItemRow => ({
  id: 'i1', timetableId: 't', day: 6, categoryId: 'c1', title: '박물관', startTime: null, minutes: null, memo: null, sort: 1, ...over,
});
const run = (items: KidWeekendItemRow[], homeworks: KidHomeworkRow[], checks: { date: string; homeworkId: string; doneAt: string }[] = []) =>
  weekendEntries({ timetableId: 't', satDate: SAT, sunDate: SUN, items, categories: cats, homeworks, checks });

describe('weekendEntries (주말 한 칸)', () => {
  it('토·일 항목이 한 목록에 합쳐지고 토 → 일 순서, 요일 표시가 붙는다', () => {
    const r = run([item({ id: 'a', day: 7, title: '일요 복습' }), item({ id: 'b', day: 6, title: '토요 체험' })], []);
    expect(r.map((e) => `${e.dayLabel}:${e.title}`)).toEqual(['토:토요 체험', '일:일요 복습']);
  });
  it('하는 날이 토·일 둘 다인 숙제는 한 줄로 합치고 요일별 메모를 붙인다', () => {
    const r = run([], [hw({ weekdays: [6, 7], dayMemos: { '6': '1~10쪽', '7': '11~20쪽' } })]);
    expect(r).toHaveLength(1);
    expect(r[0].dayLabel).toBe('토·일');
    expect(r[0].memo).toBe('토 1~10쪽 · 일 11~20쪽');
  });
  it('일요일에만 하는 숙제는 "일", 평일 숙제는 나오지 않는다', () => {
    const r = run([], [hw({ id: 'a', weekdays: [7] }), hw({ id: 'b', weekdays: [1, 2] })]);
    expect(r.map((e) => e.dayLabel)).toEqual(['일']);
  });
  it('숙제를 골라 넣은 항목은 숙제 줄 하나로만 보인다(자동 줄과 겹치지 않음)', () => {
    const h = hw({ weekdays: [6] });
    const r = run([item({ homeworkId: h.id, title: h.name })], [h]);
    expect(r).toHaveLength(1);
    expect(r[0].kind).toBe('homework');
    expect(r[0].homework?.id).toBe(h.id);
  });
  it('체크한 날짜는 done, 사용 안 함 숙제는 빠진다', () => {
    const h = hw({ weekdays: [6] });
    expect(run([], [h], [{ date: SAT, homeworkId: h.id, doneAt: 'x' }])[0].done).toBe(true);
    expect(run([], [hw({ weekdays: [6], active: false })])).toEqual([]);
  });
});
