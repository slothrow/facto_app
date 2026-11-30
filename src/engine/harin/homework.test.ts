import { describe, expect, it } from 'vitest';
import type { KidHomeworkRow } from '../../storage/rosterTypes.ts';
import {
  currentWeekDates,
  fullWeekDates,
  homeworkMemoOn,
  homeworksForDate,
  migrateLegacyHomeworks,
  missedHomeworks,
  nextWorkdayOnOrAfter,
  previousWorkday,
  repeatLabel,
  weekDates,
} from './homework.ts';

// 2026-11-30 = 월요일
const MON = '2026-11-30';
const TUE = '2026-12-01';
const WED = '2026-12-02';
const THU = '2026-12-03';
const FRI = '2026-12-04';
const SAT = '2026-12-05';
const SUN = '2026-12-06';

let n = 0;
const hw = (over: Partial<KidHomeworkRow>): KidHomeworkRow => ({
  id: `h${++n}`,
  name: `숙제${n}`,
  subject: 'other',
  emoji: '✏️',
  minutes: null,
  memo: null,
  active: true,
  weekdays: [1, 2, 3, 4, 5],
  specificDates: [],
  dayMemos: {},
  activityId: null,
  sort: n,
  ...over,
});
const ids = (list: KidHomeworkRow[]) => list.map((h) => h.id);

describe('homeworksForDate (하는 날을 직접 고른다)', () => {
  it('매주 반복: 월·수·금 → 화요일엔 없고 수요일엔 있다', () => {
    const h = hw({ weekdays: [1, 3, 5] });
    expect(homeworksForDate(TUE, [h])).toEqual([]);
    expect(ids(homeworksForDate(WED, [h]))).toEqual([h.id]);
  });

  it('화요일 학원 숙제를 일·월에 나눠서(요일 여러 개, 학원 연결은 날짜에 영향 없음)', () => {
    const h = hw({ weekdays: [7, 1], activityId: 'eng' });
    expect(ids(homeworksForDate(SUN, [h]))).toEqual([h.id]);
    expect(ids(homeworksForDate(MON, [h]))).toEqual([h.id]);
    expect(homeworksForDate(TUE, [h])).toEqual([]);
    expect(homeworksForDate(SAT, [h])).toEqual([]);
  });

  it('특정 날짜(여러 개): 그 날짜에만, 요일 반복과 같이 써도 된다', () => {
    const once = hw({ weekdays: [], specificDates: [WED, SAT] });
    expect(ids(homeworksForDate(WED, [once]))).toEqual([once.id]);
    expect(ids(homeworksForDate(SAT, [once]))).toEqual([once.id]);
    expect(homeworksForDate(THU, [once])).toEqual([]);
    expect(homeworksForDate('2026-12-09', [once])).toEqual([]); // 다음 주 수요일엔 없다
    const both = hw({ weekdays: [1], specificDates: [THU] });
    expect(ids(homeworksForDate(MON, [both]))).toEqual([both.id]);
    expect(ids(homeworksForDate(THU, [both]))).toEqual([both.id]);
    expect(homeworksForDate(TUE, [both])).toEqual([]);
  });

  it('주말(토=6·일=7)도 계산한다', () => {
    const w = hw({ weekdays: [6, 7] });
    expect(ids(homeworksForDate(SAT, [w]))).toEqual([w.id]);
    expect(ids(homeworksForDate(SUN, [w]))).toEqual([w.id]);
    expect(homeworksForDate(MON, [w])).toEqual([]);
  });

  it('사용 안 함은 빠진다', () => {
    expect(homeworksForDate(MON, [hw({ active: false })])).toEqual([]);
  });

  it('숙제 순서(sort)대로 나온다', () => {
    const a = hw({ sort: 5 });
    const b = hw({ sort: 1 });
    expect(ids(homeworksForDate(MON, [a, b]))).toEqual([b.id, a.id]);
  });
});

describe('homeworkMemoOn (요일·날짜별 메모)', () => {
  const h = hw({ weekdays: [7, 1], dayMemos: { '7': '1~10쪽', '1': '11~20쪽', '2026-12-07': '이번 주만 21쪽' } });
  it('요일 메모', () => {
    expect(homeworkMemoOn(h, SUN)).toBe('1~10쪽');
    expect(homeworkMemoOn(h, MON)).toBe('11~20쪽');
  });
  it('그 날짜 메모가 요일 메모보다 먼저', () => {
    expect(homeworkMemoOn(h, '2026-12-07')).toBe('이번 주만 21쪽');
  });
  it('메모가 없거나 공백이면 null', () => {
    expect(homeworkMemoOn(h, WED)).toBeNull();
    expect(homeworkMemoOn(hw({ dayMemos: { '3': '  ' } }), WED)).toBeNull();
  });
});

describe('어제 못 한 숙제·주 계산', () => {
  it('직전 평일: 월요일이면 금요일, 주말은 null', () => {
    expect(previousWorkday(TUE)).toBe(MON);
    expect(previousWorkday(MON)).toBe('2026-11-27');
    expect(previousWorkday(SAT)).toBeNull();
  });

  it('어제 숙제 중 체크 안 한 것만 나온다', () => {
    const a = hw({ weekdays: [1] });
    const b = hw({ weekdays: [1] });
    const r = missedHomeworks(TUE, [a, b], [{ date: MON, homeworkId: a.id, doneAt: 'x' }]);
    expect(r.date).toBe(MON);
    expect(ids(r.homeworks)).toEqual([b.id]);
    expect(missedHomeworks(SAT, [a], []).homeworks).toEqual([]);
  });

  it('weekDates는 월~금, 주말이면 다음 주를 보여 준다', () => {
    expect(weekDates(WED)).toEqual([MON, TUE, WED, THU, FRI]);
    expect(currentWeekDates(SAT)[0]).toBe('2026-12-07');
    expect(currentWeekDates(SUN)[0]).toBe('2026-12-07');
    expect(currentWeekDates(WED)[0]).toBe(MON);
  });

  it('fullWeekDates는 월~일 7일(일요일은 그 전 주)', () => {
    expect(fullWeekDates(WED)).toEqual([MON, TUE, WED, THU, FRI, SAT, SUN]);
    expect(fullWeekDates(SUN)[0]).toBe(MON);
  });

  it('nextWorkdayOnOrAfter: 평일은 그날, 주말은 다음 월요일', () => {
    expect(nextWorkdayOnOrAfter(WED)).toBe(WED);
    expect(nextWorkdayOnOrAfter(SAT)).toBe('2026-12-07');
    expect(nextWorkdayOnOrAfter(SUN)).toBe('2026-12-07');
  });

  it('repeatLabel', () => {
    expect(repeatLabel(hw({ weekdays: [1, 3] }))).toBe('매주 월·수');
    expect(repeatLabel(hw({ weekdays: [7, 1] }))).toBe('매주 월·일');
    expect(repeatLabel(hw({ weekdays: [], specificDates: ['2026-12-03', '2026-12-10'] }))).toBe('12/3, 12/10');
    expect(repeatLabel(hw({ weekdays: [2], specificDates: ['2026-12-24'] }))).toBe('매주 화 · 12/24');
    expect(repeatLabel(hw({ weekdays: [] }))).toBe('하는 날 없음');
  });
});

describe('migrateLegacyHomeworks (예전 학원·한 번만 숙제 → 요일·날짜)', () => {
  const tts = [
    { id: 'main', isMain: true, sort: 1 },
    { id: 'other', isMain: false, sort: 2 },
  ];
  const blk = (timetableId: string, weekday: number, activityId: string | null) => ({ timetableId, weekday, activityId });
  const blocks = [blk('main', 2, 'eng'), blk('main', 4, 'eng'), blk('other', 1, 'eng')];

  it('학원 화·목 + 전날 → 월·수 (보이는 결과가 그대로, 대표 시간표만 본다)', () => {
    const [r] = migrateLegacyHomeworks([{ id: 'x', repeatType: 'academy', weekdays: null, activityId: 'eng', dueRule: 'day_before' }], tts, blocks);
    expect(r.weekdays).toEqual([1, 3]);
    expect(r.specificDates).toEqual([]);
    expect('repeatType' in r).toBe(false);
  });
  it('학원 화·목 + 당일 → 화·목, 월요일 수업 + 전날 → 금요일', () => {
    const [r] = migrateLegacyHomeworks([{ id: 'x', repeatType: 'academy', activityId: 'eng', dueRule: 'same_day' }], tts, blocks);
    expect(r.weekdays).toEqual([2, 4]);
    const [m] = migrateLegacyHomeworks([{ id: 'x', repeatType: 'academy', activityId: 'eng', dueRule: 'day_before' }], tts, [blk('main', 1, 'eng')]);
    expect(m.weekdays).toEqual([5]);
  });
  it('한 번만 → 특정 날짜, 매일은 그대로', () => {
    const [o, d] = migrateLegacyHomeworks(
      [
        { id: 'o', repeatType: 'once', weekdays: null, dueDate: '2026-12-03' },
        { id: 'd', repeatType: 'daily', weekdays: [1, 2] },
      ],
      tts,
      blocks,
    );
    expect(o.specificDates).toEqual(['2026-12-03']);
    expect(o.weekdays).toEqual([]);
    expect(d.weekdays).toEqual([1, 2]);
  });
  it('이미 새 모양이면 그대로 둔다', () => {
    const [r] = migrateLegacyHomeworks([{ id: 'n', weekdays: [7], specificDates: [], dayMemos: { '7': 'a' } }], tts, blocks);
    expect(r.weekdays).toEqual([7]);
    expect(r.dayMemos).toEqual({ '7': 'a' });
  });
});
