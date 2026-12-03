import { describe, expect, it } from 'vitest';
import { firstFreeStart, freeMinutes, homeworkMinutes, unplacedHomeworks } from './summary.ts';
import { clipChars, blockShort, homeworkShort } from './names.ts';
import type { KidHomeworkRow } from '../../storage/rosterTypes.ts';

const b = (s: string, e: string) => ({ startTime: s, endTime: e });

describe('빈 시간 합계', () => {
  it('첫 일정~마지막 일정 사이 30분 이상 빈 구간만 더한다', () => {
    // 14:00~15:00, (30분 빈), 15:30~16:00, (20분 빈: 제외), 16:20~17:00
    expect(freeMinutes([b('14:00', '15:00'), b('15:30', '16:00'), b('16:20', '17:00')])).toBe(30);
  });
  it('이동 시간도 찬 시간으로 센다', () => {
    expect(freeMinutes([b('14:00', '15:00'), b('16:00', '17:00')], [b('15:00', '15:20')])).toBe(40);
  });
  it('일정이 없거나 하나면 0, 겹쳐도 안전', () => {
    expect(freeMinutes([])).toBe(0);
    expect(freeMinutes([b('14:00', '15:00')])).toBe(0);
    expect(freeMinutes([b('14:00', '16:00'), b('15:00', '15:30'), b('16:40', '17:00')])).toBe(40);
  });
  it('가장 빠른 빈 칸', () => {
    expect(firstFreeStart([b('13:00', '14:00')], [], { start: 780, end: 1380 }, 20)).toBe(840);
    expect(firstFreeStart([b('13:00', '23:00')], [], { start: 780, end: 1380 }, 20)).toBeNull();
  });
});

const hw = (id: string, weekdays: number[], active = true): KidHomeworkRow => ({
  id, name: id, subject: 'math', emoji: '', minutes: 20, memo: null, active, weekdays, specificDates: [], dayMemos: {}, activityId: null, sort: 1,
});

describe('시간 안 정한 숙제', () => {
  // 2026-12-02 = 수요일(3)
  const blocks = [{ id: 'b1', weekday: 3 }, { id: 'b2', weekday: 4 }];
  it('그 요일 블록에 들어가지 않은 숙제만', () => {
    const r = unplacedHomeworks({ weekday: 3, date: '2026-12-02', blocks, items: [{ blockId: 'b1', homeworkId: 'a' }], homeworks: [hw('a', [3]), hw('c', [3]), hw('d', [4]), hw('e', [3], false)] });
    expect(r.map((h) => h.id)).toEqual(['c']);
  });
  it('다른 요일 블록에 들어간 것은 그 요일 기준이 아니다', () => {
    const r = unplacedHomeworks({ weekday: 3, date: '2026-12-02', blocks, items: [{ blockId: 'b2', homeworkId: 'a' }], homeworks: [hw('a', [3])] });
    expect(r.map((h) => h.id)).toEqual(['a']);
  });
  it('숙제 합계 분', () => {
    expect(homeworkMinutes([{ id: 'b1' }], [{ blockId: 'b1', minutes: 20 }, { blockId: 'b1', minutes: null }, { blockId: 'x', minutes: 30 }])).toBe(20);
  });
});

describe('짧은 이름', () => {
  it('글자 수 제한과 자동 앞 글자', () => {
    expect(clipChars(' 가나다라마바 ', 5)).toBe('가나다라마');
    expect(homeworkShort({ name: '수학 기탄 풀이', shortName: null })).toBe('수학 기');
    expect(homeworkShort({ name: '수학 기탄 풀이', shortName: '수학기탄' })).toBe('수학기탄');
    expect(blockShort('라포영어학원', null)).toBe('라포영어학');
    expect(blockShort('도서관', '')).toBe('도서관');
  });
});
