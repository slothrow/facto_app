// 토요보강 예약 계산(순수 함수).
// - 보강 날짜: 그 달의 보강데이(달력에서 지정한 토요일)만
// - 타임: 10:00~14:00, 30분(앞 시간에 이미 들어 있는 예약이 있으면 그 시간까지 타임을 늘려 보여 준다). 한 타임에 여러 명
// - 한 아이는 같은 날 두 타임까지(같은 타임 두 번은 안 됨). 세 번째는 막는다
// - 결석에서 이어지는 "미정 학생" 목록은 없앴다(출석·결석 기능 제거, PROMPTS_18)
import { scheduleFor } from '../../app/scheduleInput.ts';
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';
import { monthEnd, monthStart } from '../../engine/dates.ts';
import { newId, type MakeupBookingRow, type RosterChange, type RosterData, type StudentRow } from '../../storage/rosterTypes.ts';
import type { AppData } from '../../storage/types.ts';

export const MAKEUP_START = '10:00';
export const MAKEUP_END = '14:00';
export const MAKEUP_MINUTES = 30;
/** 한 아이가 같은 날 들어갈 수 있는 타임 수 */
export const MAX_SLOTS_PER_STUDENT = 2;

export function makeupSlots(start = MAKEUP_START, end = MAKEUP_END): string[] {
  const out: string[] = [];
  for (let m = toMinutes(start); m + MAKEUP_MINUTES <= toMinutes(end); m += MAKEUP_MINUTES) out.push(fromMinutes(m));
  return out;
}

/** 그날 보여 줄 타임: 기본 10:00~14:00 + 그보다 이른 예약이 있으면 그 시간부터(예약이 숨지 않게) */
export function slotsForDay(bookings: Pick<MakeupBookingRow, 'startTime'>[]): string[] {
  const earliest = bookings.map((b) => b.startTime).sort()[0];
  return makeupSlots(earliest && earliest < MAKEUP_START ? earliest : MAKEUP_START, MAKEUP_END);
}

/** 그 달의 보강데이 */
export function makeupDaysIn(data: AppData, ym: string): string[] {
  const out = scheduleFor(data, { from: monthStart(ym), to: monthEnd(ym) });
  return out.monthSummaries.find((s) => s.calendarMonth === ym)?.makeupDays ?? [];
}

export interface SlotEntry {
  booking: MakeupBookingRow;
  student: StudentRow | null;
  /** 같은 아이가 이 날 두 타임이면 1/2, 2/2. 한 타임이면 null */
  ordinal: { n: number; of: number } | null;
}

export interface SlotView {
  time: string;
  /** 이 타임에 들어 있는 학생들(들어온 순서) */
  entries: SlotEntry[];
}

/** 같은 아이의 그날 예약 순서(시간순)에서 몇 번째인지 */
export function ordinalOf(bookings: MakeupBookingRow[], booking: MakeupBookingRow): { n: number; of: number } | null {
  const mine = bookings.filter((b) => b.date === booking.date && b.studentId === booking.studentId).sort((a, b) => a.startTime.localeCompare(b.startTime));
  return mine.length > 1 ? { n: mine.findIndex((b) => b.id === booking.id) + 1, of: mine.length } : null;
}

/** 한 날의 타임 목록(이름 칩 포함) */
export function daySlots(roster: Pick<RosterData, 'students' | 'makeupBookings'>, date: string): SlotView[] {
  const byId = new Map(roster.students.map((s) => [s.id, s]));
  const bookings = roster.makeupBookings.filter((b) => b.date === date);
  return slotsForDay(bookings).map((time) => ({
    time,
    entries: bookings
      .filter((b) => b.startTime === time)
      .map((booking) => ({ booking, student: byId.get(booking.studentId) ?? null, ordinal: ordinalOf(bookings, booking) })),
  }));
}

export interface MakeupSummary {
  /** 첫 예약 타임 시작 ~ 마지막 예약 타임 끝(+30분). 예약이 없으면 null */
  range: [string, string] | null;
  /** 보강 오는 아이 수(한 아이가 두 타임이어도 1명) */
  people: number;
}

export function makeupSummary(bookings: Pick<MakeupBookingRow, 'startTime' | 'studentId'>[]): MakeupSummary {
  if (bookings.length === 0) return { range: null, people: 0 };
  const times = bookings.map((b) => b.startTime).sort();
  return {
    range: [times[0], fromMinutes(toMinutes(times[times.length - 1]) + MAKEUP_MINUTES)],
    people: new Set(bookings.map((b) => b.studentId)).size,
  };
}

export interface MonthMakeup {
  days: { date: string; slots: SlotView[]; summary: MakeupSummary }[];
  /** 그 달 예약인데 날짜가 보강데이가 아니게 된 것(보강데이를 바꾼 경우) */
  misplaced: { booking: MakeupBookingRow; student: StudentRow | null }[];
}

export function monthMakeup(data: AppData, roster: Pick<RosterData, 'students' | 'makeupBookings'>, ym: string): MonthMakeup {
  const byId = new Map(roster.students.map((s) => [s.id, s]));
  const days = makeupDaysIn(data, ym);
  const bookings = roster.makeupBookings.filter((b) => b.date.slice(0, 7) === ym);
  return {
    days: days.map((date) => ({ date, slots: daySlots(roster, date), summary: makeupSummary(bookings.filter((b) => b.date === date)) })),
    misplaced: bookings.filter((b) => !days.includes(b.date)).map((b) => ({ booking: b, student: byId.get(b.studentId) ?? null })),
  };
}

export type AddBookingPlan = { ok: true; change: RosterChange } | { ok: false; reason: string };

/** 한 타임에 이 인원 이상이면 경고만 한다(막지는 않음) */
export const SLOT_WARN_COUNT = 6;

/** 그 타임에 예약된 인원 */
export const slotCount = (roster: Pick<RosterData, 'makeupBookings'>, date: string, startTime: string) =>
  roster.makeupBookings.filter((b) => b.date === date && b.startTime === startTime).length;

/** 같은 아이의 그날 다른 예약을 보고 넣을 수 있는지 판단 */
function conflictFor(others: MakeupBookingRow[], startTime: string): string | null {
  if (others.some((b) => b.startTime === startTime)) return '이미 이 타임에 들어 있어요';
  if (others.length >= MAX_SLOTS_PER_STUDENT) return '한 아이는 하루 두 타임까지예요';
  return null;
}

/** 토요 보강 타임에 학생 한 명 추가. 한 타임 인원 제한은 없고, 한 아이는 같은 날 두 타임까지 */
export function planAddBooking(roster: Pick<RosterData, 'makeupBookings'>, studentId: string, date: string, startTime: string): AddBookingPlan {
  const reason = conflictFor(roster.makeupBookings.filter((b) => b.studentId === studentId && b.date === date), startTime);
  if (reason) return { ok: false, reason };
  return { ok: true, change: { upsert: { makeupBookings: [{ id: newId(), studentId, date, startTime, memo: null }] } } };
}

/** 예약 옮기기: 옮길 날에 같은 아이의 다른 예약이 이미 두 개거나 같은 타임이면 막는다 */
export function planMoveBooking(roster: Pick<RosterData, 'makeupBookings'>, booking: MakeupBookingRow, date: string, startTime: string): AddBookingPlan {
  if (booking.date === date && booking.startTime === startTime) return { ok: false, reason: '지금 있는 타임이에요' };
  const reason = conflictFor(roster.makeupBookings.filter((b) => b.id !== booking.id && b.studentId === booking.studentId && b.date === date), startTime);
  if (reason) return { ok: false, reason };
  return { ok: true, change: { upsert: { makeupBookings: [{ ...booking, date, startTime }] } } };
}

/** 이 타임이 붐비는지(6명 이상이면 경고 표시만) */
export const slotCrowded = (count: number) => count >= SLOT_WARN_COUNT;

export const planCancelBooking = (b: MakeupBookingRow): RosterChange => ({ remove: { makeupBookings: [b] } });
