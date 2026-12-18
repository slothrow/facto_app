import { describe, expect, it } from 'vitest';
import { createSeedAppData } from '../../data/seedAppData.ts';
import { applyChange, emptyRoster, type RosterData } from '../../storage/rosterTypes.ts';
import { blankStudent } from '../roster/students/studentModel.ts';
import { makeupDaysIn, makeupSlots, makeupSummary, monthMakeup, slotsForDay, planAddBooking, planCancelBooking, planMoveBooking, slotCrowded, bookingsOutside, defaultMakeupHours, makeupHoursFor, withDayHours, type AddBookingPlan } from './makeupModel.ts';

const data = createSeedAppData();

/** 예약 계획이 성공이어야 하는 곳에서 변경만 꺼낸다 */
const ok = (p: AddBookingPlan) => {
  if (!p.ok) throw new Error(p.reason);
  return p.change;
};

function roster(): RosterData {
  return {
    ...emptyRoster(),
    students: [
      { ...blankStudent('가', '2026-09-01'), id: 's1' },
      { ...blankStudent('나', '2026-09-01'), id: 's2' },
      { ...blankStudent('다', '2026-09-01'), id: 's3', status: 'left' },
    ],
    absences: [
      { date: '2026-11-10', classId: 'c', studentId: 's1' },
      { date: '2026-11-24', classId: 'c', studentId: 's1' },
      { date: '2026-11-12', classId: 'c', studentId: 's2' },
      { date: '2026-11-12', classId: 'c', studentId: 's3' },
      { date: '2026-10-30', classId: 'c', studentId: 's2' },
    ],
  };
}

describe('토요보강', () => {
  it('타임: 10:00~14:00, 30분씩 8개', () => {
    expect(makeupSlots()).toEqual(['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30']);
  });

  it('보강 날짜는 그 달 보강데이(시드: 11/28, 12/19)', () => {
    expect(makeupDaysIn(data, '2026-11')).toEqual(['2026-11-28']);
    expect(makeupDaysIn(data, '2026-12')).toEqual(['2026-12-19']);
  });

  it('한 타임에 여러 명을 자유롭게 넣을 수 있다(인원 상한 없음)', () => {
    let r = roster();
    const ids = ['s1', 's2', 'x3', 'x4', 'x5', 'x6', 'x7'];
    for (const id of ids) r = applyChange(r, ok(planAddBooking(r, id, '2026-11-28', '10:00')));
    const slot = monthMakeup(data, r, '2026-11').days[0].slots.find((x) => x.time === '10:00')!;
    expect(slot.entries).toHaveLength(7);
    // 5명까지는 조용하고 6명부터 경고 표시만
    expect([5, 6, 7].map(slotCrowded)).toEqual([false, true, true]);
  });

  it('같은 타임 두 번만 막고, 같은 날 3·4타임도 들어가며 순번은 1/N…N/N', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    expect(planAddBooking(r, 's1', '2026-11-28', '10:00')).toMatchObject({ ok: false, reason: '이미 이 타임에 들어 있어요' });
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '11:30')));
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '12:00')));
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '12:30')));
    expect(planAddBooking(r, 's1', '2026-11-28', '12:30')).toMatchObject({ ok: false, reason: '이미 이 타임에 들어 있어요' });
    // 다른 학생은 같은 타임에 들어갈 수 있다
    expect(planAddBooking(r, 's2', '2026-11-28', '10:00').ok).toBe(true);
    // 네 타임이면 칩에 1/4 … 4/4
    const slots = monthMakeup(data, r, '2026-11').days[0].slots;
    expect(slots.find((x) => x.time === '10:00')!.entries.find((e) => e.booking.studentId === 's1')!.ordinal).toEqual({ n: 1, of: 4 });
    expect(slots.find((x) => x.time === '11:30')!.entries[0].ordinal).toEqual({ n: 2, of: 4 });
    expect(slots.find((x) => x.time === '12:00')!.entries[0].ordinal).toEqual({ n: 3, of: 4 });
    expect(slots.find((x) => x.time === '12:30')!.entries[0].ordinal).toEqual({ n: 4, of: 4 });
  });

  it('예약 옮기기: 옮길 날 다른 예약이 같은 타임이면 막는다', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '11:00')));
    expect(planMoveBooking(r, r.makeupBookings[0], '2026-11-28', '11:00')).toMatchObject({ ok: false });
    expect(planMoveBooking(r, r.makeupBookings[0], '2026-11-28', '12:00').ok).toBe(true);
  });

  it('예약 옮기기: 다른 타임으로 옮기고, 같은 학생이 그날 다른 예약이 있으면 막는다', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    const b = r.makeupBookings[0];
    r = applyChange(r, ok(planMoveBooking(r, b, '2026-11-28', '11:30')));
    expect(r.makeupBookings).toHaveLength(1);
    expect(r.makeupBookings[0].startTime).toBe('11:30');
    expect(planMoveBooking(r, r.makeupBookings[0], '2026-11-28', '11:30')).toMatchObject({ ok: false });
  });

  it('학생이 한 달에 두 번 보강해도 막지 않는다(월 1회는 안내만)', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-14', '10:00')));
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    expect(r.makeupBookings).toHaveLength(2);
  });

  it('취소하면 타임이 비고, 요약(시간 범위·인원)이 계산된다', () => {
    let r = roster();
    expect(makeupSummary([])).toEqual({ range: null, people: 0 });
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:30')));
    r = applyChange(r, ok(planAddBooking(r, 's2', '2026-11-28', '12:00')));
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '12:00')));
    expect(makeupSummary(r.makeupBookings)).toEqual({ range: ['10:30', '12:30'], people: 2 });
    expect(makeupSummary([{ startTime: '10:00', studentId: 'a' }, { startTime: '12:30', studentId: 'b' }]).range).toEqual(['10:00', '13:00']);
    r = applyChange(r, planCancelBooking(r.makeupBookings[0]));
    expect(r.makeupBookings).toHaveLength(2);
  });

  it('이른 시간(9시)에 이미 들어 있는 예약은 타임을 늘려 보여 준다', () => {
    let r = roster();
    r = applyChange(r, { upsert: { makeupBookings: [{ id: 'b', studentId: 's1', date: '2026-11-28', startTime: '09:00', memo: null }] } });
    const slots = monthMakeup(data, r, '2026-11').days[0].slots.map((x) => x.time);
    expect(slots[0]).toBe('09:00');
    expect(slotsForDay([])[0]).toBe('10:00');
  });

  it('보강데이가 바뀌면 그 예약은 "날짜 확인 필요"', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    const moved = { ...data, makeupOverrides: [...data.makeupOverrides, { date: '2026-11-28', type: 'remove' as const }, { date: '2026-11-21', type: 'add' as const }] };
    const m = monthMakeup(moved, r, '2026-11');
    expect(m.misplaced.map((x) => x.booking.studentId)).toEqual(['s1']);
  });
});

describe('보강데이 시간(PROMPTS_24)', () => {
  const bk = (startTime: string) => ({ startTime, studentId: 's' + startTime });
  const withMakeup = (makeup: NonNullable<typeof data.settings.makeup>) => ({ ...data.settings, makeup });

  it('설정이 없으면 기본 10:00~2:00(예전 데이터)', () => {
    expect(defaultMakeupHours(data.settings)).toEqual({ start: '10:00', end: '14:00' });
    expect(makeupHoursFor(data.settings, '2026-11-28')).toEqual({ start: '10:00', end: '14:00' });
    expect(slotsForDay([]).length).toBe(8);
  });
  it('그날 10~3이면 타임이 2:00~2:30, 2:30~3:00 늘어난다', () => {
    const s = withMakeup({ days: { '2026-11-28': { start: '10:00', end: '15:00' } } });
    const h = makeupHoursFor(s, '2026-11-28');
    const slots = slotsForDay([], h);
    expect(slots.slice(-2)).toEqual(['14:00', '14:30']);
    expect(slots).toHaveLength(10);
    expect(makeupHoursFor(s, '2026-12-05')).toEqual({ start: '10:00', end: '14:00' });
  });
  it('9:30~1:00', () => {
    const slots = slotsForDay([], { start: '09:30', end: '13:00' });
    expect(slots[0]).toBe('09:30');
    expect(slots.at(-1)).toBe('12:30');
  });
  it('기본 시간을 설정에서 바꾸면 모든 날에 적용, 그날 값이 우선', () => {
    const s = withMakeup({ start: '10:00', end: '15:00', days: { '2026-11-28': { start: '11:00', end: '13:00' } } });
    expect(makeupHoursFor(s, '2026-12-05')).toEqual({ start: '10:00', end: '15:00' });
    expect(makeupHoursFor(s, '2026-11-28')).toEqual({ start: '11:00', end: '13:00' });
  });
  it('줄였는데 밖에 예약이 있으면 그 타임은 계속 보이고 안내 인원이 나온다', () => {
    const hours = { start: '10:00', end: '14:00' };
    const bookings = [bk('09:30'), bk('14:30'), bk('11:00')];
    const slots = slotsForDay(bookings, hours);
    expect(slots[0]).toBe('09:30');
    expect(slots.at(-1)).toBe('14:30');
    expect(bookingsOutside(bookings, hours)).toEqual({ count: 2, times: ['09:30', '14:30'] });
    expect(bookingsOutside([bk('11:00')], hours).count).toBe(0);
  });
  it('기본과 같게 되돌리면 그날 값을 저장하지 않는다 / 뒤집힌 값은 기본', () => {
    const s = withMakeup({ days: { '2026-11-28': { start: '10:00', end: '15:00' } } });
    const back = withDayHours(s, '2026-11-28', { start: '10:00', end: '14:00' });
    expect(back?.days).toEqual({});
    expect(withDayHours(s, '2026-11-28', null)?.days).toEqual({});
    expect(defaultMakeupHours(withMakeup({ start: '15:00', end: '10:00' }))).toEqual({ start: '10:00', end: '14:00' });
  });
  it('monthMakeup이 그날 시간으로 타임을 만든다', () => {
    const d = { ...data, settings: withMakeup({ days: { '2026-11-28': { start: '10:00', end: '15:00' } } }) };
    expect(monthMakeup(d, roster(), '2026-11').days[0].slots).toHaveLength(10);
  });
});
