import { describe, expect, it } from 'vitest';
import { createSeedAppData } from '../../data/seedAppData.ts';
import { setHolidayIgnored, setSkip } from '../../app/mutations.ts';
import { emptyRoster, type RosterData, type TrialLessonRow } from '../../storage/rosterTypes.ts';
import { buildPlanGrid, gridDates, impactDiagram, isFreeTrial, newTrial, similarTrial, trialRest, trialsOfDay, trialText, withTrialText } from './planModel.ts';

const data = createSeedAppData();
const roster = (p: Partial<RosterData> = {}): RosterData => ({ ...emptyRoster(), ...p });
const flat = (g: ReturnType<typeof buildPlanGrid>) => g.weeks.flat();

describe('달력 칸 만들기', () => {
  it('월~토 6칸, 일요일은 없다', () => {
    const w = gridDates('2026-12');
    expect(w.every((r) => r.length === 6)).toBe(true);
    expect(w[0][0]).toBe('2026-11-30'); // 12/1이 화요일 → 월요일 11/30부터
    expect(w[w.length - 1][5]).toBe('2027-01-02');
  });

  it('앞·뒤 달 날짜도 채우고 "11/30" 라벨, 체험·보강은 비운다', () => {
    const r = roster({ trialLessons: [{ ...newTrial('2026-11-30'), memo: '4시 가나다' }] });
    const cells = flat(buildPlanGrid(data, r, '2026-12', '2026-12-04'));
    const a = cells.find((c) => c.date === '2026-11-30')!;
    expect(a.adjacent).toBe(true);
    expect(a.label).toBe('11/30');
    expect(a.trials).toEqual([]);
    expect(a.weekNo).not.toBeNull(); // 회차 색 줄은 있다
    expect(cells.find((c) => c.date === '2026-12-09')!.label).toBe('9');
    expect(cells.find((c) => c.date === '2026-12-04')!.isToday).toBe(true);
  });

  it('공휴일은 이름과 함께, 수업하는 공휴일은 teaches와 회차 색이 있다', () => {
    // 확정되지 않은 달(2027년 3월 1일 삼일절 월요일)로 확인한다
    const base = flat(buildPlanGrid(data, roster(), '2027-03', '2027-02-20')).find((c) => c.date === '2027-03-01')!;
    expect(base.holiday).toEqual({ name: '삼일절', teaches: false });
    expect(base.weekNo).toBeNull();
    const on = setHolidayIgnored(data, '2027-03-01', '삼일절', true);
    const c = flat(buildPlanGrid(on, roster(), '2027-03', '2027-02-20')).find((x) => x.date === '2027-03-01')!;
    expect(c.holiday).toEqual({ name: '삼일절', teaches: true });
    expect(c.weekNo).not.toBeNull();
  });

  it('임시·대체공휴일(직접 추가)도 공휴일로 나온다', () => {
    const d = { ...data, customHolidays: [...data.customHolidays, { date: '2026-12-31', name: '임시공휴일', type: 'add' as const }] };
    const c = flat(buildPlanGrid(d, roster(), '2026-12', '2026-12-04')).find((x) => x.date === '2026-12-31')!;
    expect(c.holiday?.name).toBe('임시공휴일');
  });

  it('토요 보강데이: 예약 없음 / 10:00~1:00 / 10:30~12:30', () => {
    const sat = (r: RosterData) => flat(buildPlanGrid(data, r, '2026-12', '2026-12-04')).find((c) => c.date === '2026-12-19')!;
    expect(sat(roster()).makeup).toEqual({ range: null, people: 0 });
    const b = (id: string, startTime: string, studentId: string) => ({ id, studentId, date: '2026-12-19', startTime, memo: null });
    const r1 = roster({ makeupBookings: [b('1', '10:00', 'a'), b('2', '12:30', 'b')] });
    expect(sat(r1).makeup).toEqual({ range: ['10:00', '13:00'], people: 2 });
    const r2 = roster({ makeupBookings: [b('1', '10:30', 'a'), b('2', '12:00', 'a'), b('3', '11:00', 'c')] });
    expect(sat(r2).makeup).toEqual({ range: ['10:30', '12:30'], people: 2 });
    // 보강데이가 아닌 토요일은 보강 표시가 없다
    expect(flat(buildPlanGrid(data, roster(), '2026-12', '2026-12-04')).find((c) => c.date === '2026-12-12')!.makeup).toBeNull();
  });

  it('휴원 날: 첫 날은 이름, 다음 날부터 "휴원"', () => {
    const d = { ...data, closures: [{ id: 'c', kind: 'closed' as const, startDate: '2026-12-14', endDate: '2026-12-16', weekdays: null, label: '겨울방학', showOnCalendar: true }] };
    const cells = flat(buildPlanGrid(d, roster(), '2026-12', '2026-12-04'));
    expect(cells.find((c) => c.date === '2026-12-14')!.closure).toBe('겨울방학');
    expect(cells.find((c) => c.date === '2026-12-15')!.closure).toBe('휴원');
  });
});

describe('체험 글', () => {
  it('새 글은 memo에만, 이름·시간은 비운다', () => {
    const t = newTrial('2026-12-09');
    expect(t).toMatchObject({ name: '', startTime: null, waitlistId: null, memo: '' });
    expect(isFreeTrial(t)).toBe(true);
    expect(trialText(roster(), { ...t, memo: '6시반 김하준 7세' })).toBe('6시반 김하준 7세');
  });

  it('예전 행은 시간·이름·학년·메모를 이어 붙여 한 칸 글로 보이고, 고치면 memo로 합쳐 저장된다', () => {
    const old: TrialLessonRow = { id: 'x', date: '2026-12-09', classId: null, waitlistId: null, name: '이서윤', memo: '엄마 상담', startTime: '16:30', gradeCode: 6, gradeBasisYear: 2026 };
    expect(isFreeTrial(old)).toBe(false);
    expect(trialText(roster(), old)).toBe('4:30 이서윤 7세 엄마 상담');
    const saved = withTrialText(old, '4:30 이서윤 7세 엄마 상담 수정');
    expect(saved).toMatchObject({ name: '', startTime: null, gradeCode: null, memo: '4:30 이서윤 7세 엄마 상담 수정' });
    expect(isFreeTrial(saved)).toBe(true);
  });

  it('반에 붙인 체험은 classId를 가진다', () => {
    expect(newTrial('2026-12-09', 'cls').classId).toBe('cls');
  });
});

describe('체험 한 곳에서 보기(K1)', () => {
  const mk = (id: string, memo: string, classId: string | null = null, date = '2026-12-18'): TrialLessonRow => ({ ...newTrial(date, classId), id, memo });
  const r = (rows: TrialLessonRow[]) => ({ ...roster(), trialLessons: rows });

  it('그날 체험을 반에 붙은 것·안 붙은 것 모두, 시간 글자 순 → 만든 순으로 합친다', () => {
    const rows = [mk('a', '7시 김팩토'), mk('b', '6시반 이팩토', 'cls'), mk('c', '메모만'), mk('d', '6:30 박팩토'), mk('e', '다른 날', null, '2026-12-19')];
    expect(trialsOfDay(r(rows), '2026-12-18').map((t) => t.id)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('시간 글자를 뺀 나머지가 같으면 비슷한 체험으로 본다', () => {
    expect(trialRest('6시 40분 김팩토 7세')).toBe('김팩토 7세');
    expect(trialRest('7시 김팩토')).toBe('김팩토');
    expect(trialRest('6:40 김팩토')).toBe('김팩토');
    const rows = [mk('a', '6시반 김팩토 7세', 'cls')];
    expect(similarTrial(r(rows), '2026-12-18', '7시 김팩토 7세')?.id).toBe('a');
    expect(similarTrial(r(rows), '2026-12-18', '7시 이팩토 7세')).toBeNull();
    expect(similarTrial(r(rows), '2026-12-19', '7시 김팩토 7세')).toBeNull();
    expect(similarTrial(r(rows), '2026-12-18', '7시 김팩토 7세', 'a')).toBeNull();
    expect(similarTrial(r(rows), '2026-12-18', '7시')).toBeNull();
  });
});

describe('휴강 그림 데이터', () => {
  it('수요일 휴강: 그 요일 4칸 지금/바뀐 뒤, 바뀌는 칸 표시', () => {
    const d = impactDiagram(data, setSkip(data, '2027-01-13', true), '2027-01-13')!;
    expect(d.weekday).toBe(3);
    expect(d.before).toHaveLength(4);
    expect(d.after).toHaveLength(4);
    expect(d.after[0].off).toBe(true);
    expect(d.before[0].off).toBe(false);
    expect(d.changed.has('2027-01-13')).toBe(true);
    expect(d.changed.size).toBeGreaterThanOrEqual(3);
    expect(d.note).toMatch(/밀림/);
  });

  it('바뀌는 것이 없으면 null', () => {
    expect(impactDiagram(data, data, '2027-01-13')).toBeNull();
  });
});

import { CELL_HEIGHT, cellLayout, type PlanCell } from './planModel.ts';

describe('칸 안 줄 수 계산(글자가 반쯤 잘리지 않게)', () => {
  const base = (p: Partial<PlanCell> = {}): Pick<PlanCell, 'adjacent' | 'weekNo' | 'holiday' | 'closure' | 'skipped' | 'events' | 'trials' | 'makeup'> => ({
    adjacent: false, weekNo: 2, holiday: null, closure: null, skipped: false, events: [], trials: [], makeup: null, ...p,
  });
  const trials = (n: number) => Array.from({ length: n }, (_, i) => `체험 ${i} 7시 이름 7세 엄마 연락처 소개`);
  const heights = [CELL_HEIGHT.phone, CELL_HEIGHT.pc];

  it.each(heights)('체험 1개는 최대 3줄 (칸 높이 %i)', (h) => {
    const l = cellLayout(base({ trials: trials(1) }), h);
    expect(l.trialLines.length).toBe(1);
    expect(l.trialLines[0]).toBeGreaterThanOrEqual(1);
    expect(l.trialLines[0]).toBeLessThanOrEqual(3);
    expect(l.used).toBeLessThanOrEqual(l.inner);
    if (h === CELL_HEIGHT.phone) expect(l.trialLines[0]).toBe(3);
  });

  it.each(heights)('체험 2·3·4개: 칩마다 1줄, 넘치면 +N (칸 높이 %i)', (h) => {
    for (const n of [2, 3, 4]) {
      const l = cellLayout(base({ trials: trials(n) }), h);
      expect(l.trialLines.every((x) => x === 1)).toBe(true);
      expect(l.trialLines.length + l.more).toBe(n);
      expect(l.used).toBeLessThanOrEqual(l.inner);
      if (l.more > 0) expect(l.showMore).toBe(true);
    }
    // 폰 높이에서 3개는 다 보이고 4개는 3개 이하 + "+N"
    if (h === CELL_HEIGHT.phone) {
      expect(cellLayout(base({ trials: trials(3) }), h).more).toBe(0);
      expect(cellLayout(base({ trials: trials(4) }), h).more).toBeGreaterThan(0);
    }
  });

  it.each(heights)('토요 보강 + 체험: 보강 먼저, 남은 높이에 체험 (칸 높이 %i)', (h) => {
    const mk = { range: ['10:30', '12:30'] as [string, string], people: 5 };
    for (const n of [1, 2, 3]) {
      const l = cellLayout(base({ weekNo: null, makeup: mk, trials: trials(n) }), h);
      expect(l.used).toBeLessThanOrEqual(l.inner);
    }
    // 보강이 있으면 체험이 보강보다 먼저 자리를 차지하지 않는다
    const withMk = cellLayout(base({ weekNo: null, makeup: mk, trials: trials(1) }), CELL_HEIGHT.phone);
    const without = cellLayout(base({ weekNo: null, trials: trials(1) }), CELL_HEIGHT.phone);
    expect(withMk.trialLines[0] ?? 0).toBeLessThanOrEqual(without.trialLines[0]);
  });

  it.each(heights)('행사 + 체험 (칸 높이 %i)', (h) => {
    for (const n of [0, 1, 2, 3]) {
      const l = cellLayout(base({ events: ['학부모 설명회'], trials: trials(n) }), h);
      expect(l.used).toBeLessThanOrEqual(l.inner);
    }
  });

  it('공휴일·휴원·휴강 칸도 안쪽 높이를 넘지 않는다', () => {
    const l = cellLayout(base({ holiday: { name: '임시공휴일', teaches: true }, trials: trials(2) }), CELL_HEIGHT.pc);
    expect(l.used).toBeLessThanOrEqual(l.inner);
    expect(cellLayout(base({ closure: '겨울방학', weekNo: null, trials: trials(3) }), CELL_HEIGHT.phone).used).toBeLessThanOrEqual(CELL_HEIGHT.phone - 9);
  });
});

import { compactTrialTime } from './planModel.ts';

describe('체험이 여러 개일 때 칩 한 줄(짧은 시간)', () => {
  it('"6시반" → "6:30", "6시 40분" → "6:40", 정시는 그대로', () => {
    expect(compactTrialTime('6시반 김하준 초1 형이랑')).toBe('6:30 김하준 초1 형이랑');
    expect(compactTrialTime('6시 40분 박다온')).toBe('6:40 박다온');
    expect(compactTrialTime('7시 이서윤 7세')).toBe('7시 이서윤 7세');
    expect(compactTrialTime('6:40 박다온')).toBe('6:40 박다온');
    expect(compactTrialTime('이름만 적음')).toBe('이름만 적음');
  });
  it('"반"으로 시작하는 낱말은 건드리지 않는다("3:30반 …")', () => {
    expect(compactTrialTime('3시반장 이름')).toBe('3시반장 이름');
  });
});
