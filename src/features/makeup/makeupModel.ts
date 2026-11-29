// 토요보강 예약 계산(순수 함수).
// - 보강 날짜: 그 달의 보강데이(달력에서 자동 제안·지정된 토요일)만
// - 타임: 9:00~14:00, 30분. 한 타임에 여러 명(인원 제한 없음, 6명 이상이면 경고만. 9단계 변경)
// - 같은 학생이 같은 날 두 번 들어가는 것만 막는다. "보강은 월 1회"는 안내만 한다(막지 않음)
// - 미정: 그 달(결석 날짜의 달력월)에 결석했는데 그 달 보강 예약이 없는 학생. 결석이 여러 번이어도 학생당 1번
import { scheduleFor } from '../../app/scheduleInput.ts';
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';
import { monthEnd, monthOf, monthStart } from '../../engine/dates.ts';
import { newId, type MakeupBookingRow, type RosterChange, type RosterData, type StudentRow } from '../../storage/rosterTypes.ts';
import type { AppData } from '../../storage/types.ts';

export const MAKEUP_START = '09:00';
export const MAKEUP_END = '14:00';
export const MAKEUP_MINUTES = 30;

export function makeupSlots(start = MAKEUP_START, end = MAKEUP_END): string[] {
  const out: string[] = [];
  for (let m = toMinutes(start); m + MAKEUP_MINUTES <= toMinutes(end); m += MAKEUP_MINUTES) out.push(fromMinutes(m));
  return out;
}

/** 그 달의 보강데이 */
export function makeupDaysIn(data: AppData, ym: string): string[] {
  const out = scheduleFor(data, { from: monthStart(ym), to: monthEnd(ym) });
  return out.monthSummaries.find((s) => s.calendarMonth === ym)?.makeupDays ?? [];
}

export interface SlotEntry {
  booking: MakeupBookingRow;
  student: StudentRow | null;
}

export interface SlotView {
  time: string;
  /** 이 타임에 들어 있는 학생들(들어온 순서) */
  entries: SlotEntry[];
}

export interface PendingStudent {
  student: StudentRow;
  /** 그 달 결석 날짜 */
  absenceDates: string[];
}

export interface MonthMakeup {
  days: { date: string; slots: SlotView[] }[];
  pending: PendingStudent[];
  /** 그 달 예약인데 날짜가 보강데이가 아니게 된 것(보강데이를 바꾼 경우) */
  misplaced: { booking: MakeupBookingRow; student: StudentRow | null }[];
}

export function monthMakeup(data: AppData, roster: Pick<RosterData, 'students' | 'absences' | 'makeupBookings'>, ym: string): MonthMakeup {
  const byId = new Map(roster.students.map((s) => [s.id, s]));
  const days = makeupDaysIn(data, ym);
  const bookings = roster.makeupBookings.filter((b) => monthOf(b.date) === ym);
  const bookedStudents = new Set(bookings.map((b) => b.studentId));

  const absMap = new Map<string, string[]>();
  for (const a of roster.absences) {
    if (monthOf(a.date) !== ym) continue;
    absMap.set(a.studentId, [...(absMap.get(a.studentId) ?? []), a.date]);
  }
  const pending: PendingStudent[] = [];
  for (const [sid, dates] of absMap) {
    const s = byId.get(sid);
    if (!s || s.status === 'left' || bookedStudents.has(sid)) continue;
    pending.push({ student: s, absenceDates: [...new Set(dates)].sort() });
  }
  pending.sort((a, b) => a.absenceDates[0].localeCompare(b.absenceDates[0]) || a.student.name.localeCompare(b.student.name, 'ko'));

  return {
    days: days.map((date) => ({
      date,
      slots: makeupSlots().map((time) => ({
        time,
        entries: bookings
          .filter((b) => b.date === date && b.startTime === time)
          .map((booking) => ({ booking, student: byId.get(booking.studentId) ?? null })),
      })),
    })),
    pending,
    misplaced: bookings
      .filter((b) => !days.includes(b.date) || !makeupSlots().includes(b.startTime))
      .map((b) => ({ booking: b, student: byId.get(b.studentId) ?? null })),
  };
}

export type AddBookingPlan = { ok: true; change: RosterChange } | { ok: false; reason: string };

/** 한 타임에 이 인원 이상이면 경고만 한다(막지는 않음) */
export const SLOT_WARN_COUNT = 6;

/** 그 타임에 예약된 인원 */
export const slotCount = (roster: Pick<RosterData, 'makeupBookings'>, date: string, startTime: string) =>
  roster.makeupBookings.filter((b) => b.date === date && b.startTime === startTime).length;

/**
 * 토요 보강 타임에 학생 한 명 추가(SPEC_students 14.3). 한 타임에 인원 제한은 없다.
 * 같은 학생이 같은 날 이미 예약돼 있으면(같은 타임이든 다른 타임이든) 중복이라 막는다.
 */
export function planAddBooking(roster: Pick<RosterData, 'makeupBookings'>, studentId: string, date: string, startTime: string): AddBookingPlan {
  const dup = roster.makeupBookings.find((b) => b.studentId === studentId && b.date === date);
  if (dup) return { ok: false, reason: dup.startTime === startTime ? '이미 이 타임에 들어 있어요' : `이 날 ${dup.startTime.replace(/^0/, '')}에 이미 예약돼 있어요` };
  return { ok: true, change: { upsert: { makeupBookings: [{ id: newId(), studentId, date, startTime, memo: null }] } } };
}

/** 예약 옮기기: 같은 학생이 옮길 날에 다른 예약이 있으면 막는다 */
export function planMoveBooking(roster: Pick<RosterData, 'makeupBookings'>, booking: MakeupBookingRow, date: string, startTime: string): AddBookingPlan {
  if (booking.date === date && booking.startTime === startTime) return { ok: false, reason: '지금 있는 타임이에요' };
  const dup = roster.makeupBookings.find((b) => b.id !== booking.id && b.studentId === booking.studentId && b.date === date);
  if (dup) return { ok: false, reason: `이 날 ${dup.startTime.replace(/^0/, '')}에 이미 예약돼 있어요` };
  return { ok: true, change: { upsert: { makeupBookings: [{ ...booking, date, startTime }] } } };
}

/** 이 타임이 붐비는지(6명 이상이면 경고 표시만) */
export const slotCrowded = (count: number) => count >= SLOT_WARN_COUNT;

export const planCancelBooking = (b: MakeupBookingRow): RosterChange => ({ remove: { makeupBookings: [b] } });
