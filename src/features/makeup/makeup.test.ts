import { describe, expect, it } from 'vitest';
import { createSeedAppData } from '../../data/seedAppData.ts';
import { applyChange, emptyRoster, type RosterData } from '../../storage/rosterTypes.ts';
import { blankStudent } from '../roster/students/studentModel.ts';
import { makeupDaysIn, makeupSlots, monthMakeup, planAddBooking, planCancelBooking, planMoveBooking, slotCrowded, type AddBookingPlan } from './makeupModel.ts';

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
  it('타임: 9:00~14:00, 30분씩 10개', () => {
    expect(makeupSlots()).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30']);
  });

  it('보강 날짜는 그 달 보강데이(시드: 11/28, 12/19)', () => {
    expect(makeupDaysIn(data, '2026-11')).toEqual(['2026-11-28']);
    expect(makeupDaysIn(data, '2026-12')).toEqual(['2026-12-19']);
  });

  it('미정: 그 달 결석한 학생, 여러 번 결석해도 1번, 퇴원생·다른 달 제외', () => {
    const m = monthMakeup(data, roster(), '2026-11');
    expect(m.pending.map((p) => [p.student.id, p.absenceDates])).toEqual([
      ['s1', ['2026-11-10', '2026-11-24']],
      ['s2', ['2026-11-12']],
    ]);
    expect(m.days[0].slots.every((s) => s.entries.length === 0)).toBe(true);
  });

  it('예약하면 미정에서 빠지고 타임에 올라간다', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    const m = monthMakeup(data, r, '2026-11');
    expect(m.pending.map((p) => p.student.id)).toEqual(['s2']);
    expect(m.days[0].slots.find((s) => s.time === '10:00')!.entries.map((e) => e.student!.id)).toEqual(['s1']);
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

  it('같은 학생을 같은 날 또 넣을 수는 없다(같은 타임·다른 타임 모두)', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    expect(planAddBooking(r, 's1', '2026-11-28', '10:00')).toMatchObject({ ok: false, reason: '이미 이 타임에 들어 있어요' });
    expect(planAddBooking(r, 's1', '2026-11-28', '11:30')).toMatchObject({ ok: false });
    // 다른 학생은 같은 타임에 들어갈 수 있다
    expect(planAddBooking(r, 's2', '2026-11-28', '10:00').ok).toBe(true);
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

  it('취소하면 다시 미정', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    r = applyChange(r, planCancelBooking(r.makeupBookings[0]));
    expect(monthMakeup(data, r, '2026-11').pending.map((p) => p.student.id)).toContain('s1');
  });

  it('보강데이가 바뀌면 그 예약은 "날짜 확인 필요"', () => {
    let r = roster();
    r = applyChange(r, ok(planAddBooking(r, 's1', '2026-11-28', '10:00')));
    const moved = { ...data, makeupOverrides: [...data.makeupOverrides, { date: '2026-11-28', type: 'remove' as const }, { date: '2026-11-21', type: 'add' as const }] };
    const m = monthMakeup(moved, r, '2026-11');
    expect(m.misplaced.map((x) => x.booking.studentId)).toEqual(['s1']);
  });
});
