import { describe, expect, it } from 'vitest';
import type { KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { autoHomeworkOfBlock, autoHomeworkPlacements } from './autoHomework.ts';

// 2026-11-30 = 월요일
const DATES = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
const STUDY = 'study';
let n = 0;
const hw = (over: Partial<KidHomeworkRow>): KidHomeworkRow => ({
  id: `h${++n}`, name: `숙제${n}`, subject: 'other', emoji: '✏️', minutes: null, memo: null, active: true, weekdays: [], specificDates: [], dayMemos: {}, activityId: null, sort: n, ...over,
});
const blk = (id: string, weekday: number, startTime: string, categoryId: string, activityId: string | null = null) => ({ id, weekday, startTime, categoryId, activityId });
const run = (blocks: ReturnType<typeof blk>[], homeworks: KidHomeworkRow[], items: { blockId: string; homeworkId: string | null }[] = []) =>
  autoHomeworkPlacements({ weekDates: DATES, blocks, items, homeworks, studyCategoryId: STUDY });

describe('autoHomeworkPlacements', () => {
  it('월·수 숙제 → 월·수의 도서관/공부(숙제 종류) 블록 아래에 자동으로', () => {
    const h = hw({ weekdays: [1, 3] });
    const blocks = [blk('mon', 1, '17:00', STUDY), blk('tue', 2, '17:00', STUDY), blk('wed', 3, '17:00', STUDY)];
    const r = run(blocks, [h]);
    expect(r.map((p) => `${p.weekday}:${p.blockId}`)).toEqual(['1:mon', '3:wed']);
  });
  it('그날 숙제 블록이 여럿이면 가장 이른 블록에', () => {
    const r = run([blk('late', 1, '19:00', STUDY), blk('early', 1, '16:00', STUDY)], [hw({ weekdays: [1] })]);
    expect(r[0].blockId).toBe('early');
  });
  it('붙일 블록이 없으면 blockId null(위 목록에서만 보인다)', () => {
    const r = run([blk('x', 1, '15:00', 'other')], [hw({ weekdays: [1] })]);
    expect(r[0].blockId).toBeNull();
  });
  it('학원 연결 숙제는 그날 그 학원 블록이 있으면 학원 블록 아래에', () => {
    const r = run([blk('eng', 1, '15:00', 'academy', 'a1'), blk('study', 1, '17:00', STUDY)], [hw({ weekdays: [1], activityId: 'a1' }), hw({ weekdays: [1] })]);
    expect(r.map((p) => p.blockId)).toEqual(['eng', 'study']);
  });
  it('이미 블록의 할 일로 넣은 숙제는 자동으로 또 붙지 않고, 그 블록을 가리킨다', () => {
    const h = hw({ weekdays: [1] });
    const blocks = [blk('a', 1, '16:00', STUDY), blk('b', 1, '19:00', STUDY)];
    const items = [{ blockId: 'b', homeworkId: h.id }];
    const r = run(blocks, [h], items);
    expect(r[0].blockId).toBe('b');
    expect(autoHomeworkOfBlock(r, items, 'b')).toEqual([]);
    expect(autoHomeworkOfBlock(r, items, 'a')).toEqual([]);
  });
  it('사용 안 함·하는 날 아닌 숙제는 없다', () => {
    const r = run([blk('a', 1, '16:00', STUDY)], [hw({ weekdays: [1], active: false }), hw({ weekdays: [2] })]);
    expect(r.map((p) => `${p.weekday}:${p.blockId}`)).toEqual(['2:null']); // 화요일 숙제는 화요일 블록이 없어 위 목록에만
  });
  it('autoHomeworkOfBlock: 그 블록에 붙은 숙제만', () => {
    const h1 = hw({ weekdays: [1] });
    const r = run([blk('a', 1, '16:00', STUDY)], [h1]);
    expect(autoHomeworkOfBlock(r, [], 'a').map((h) => h.id)).toEqual([h1.id]);
  });
});
