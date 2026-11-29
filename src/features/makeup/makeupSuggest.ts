// 결석 보강 추천(SPEC_students 14.2). 순수 함수.
// 1) 같은 수업 코드(같은 수업월·주차 진도)를 수업하는 다른 반의 날짜 — 결석일 이후, 오늘부터 3주 안, 그날 인원 5명 미만
// 2) 이번 달 토요 보강데이 시간 칸
// 3) 이번 수업월에 이미 보강한 기록이 있으면 안내만(막지 않음)
import { scheduleFor } from '../../app/scheduleInput.ts';
import { isClassOpenOn } from '../../engine/classTime.ts';
import { codeFor, type CurriculumSettings } from '../../engine/curriculum.ts';
import { addDays, monthEnd, monthOf, monthStart } from '../../engine/dates.ts';
import type { DayCell } from '../../engine/types.ts';
import type { ClassRow, RosterData } from '../../storage/rosterTypes.ts';
import type { AppData } from '../../storage/types.ts';
import { anchorsOf } from '../curriculum/curriculumModel.ts';
import { classDisplayName, classMembersOn } from '../roster/rosterModel.ts';
import { makeupDaysIn, makeupSlots } from './makeupModel.ts';

/** 오늘부터 이 기간(일) 안의 날짜만 추천 */
export const SUGGEST_DAYS = 21;
/** 이 인원 미만인 날만 추천(정원 4 + 보강 1 = 5명까지) */
export const SUGGEST_MAX_HEADCOUNT = 5;

export interface AbsenceRef {
  date: string;
  classId: string;
  studentId: string;
}

export interface WeekdayOption {
  date: string;
  classId: string;
  className: string;
  startTime: string;
  /** 그날 그 반 인원(결석 제외, 보강·체험 포함) */
  count: number;
}

export interface SaturdaySlot {
  time: string;
  /** 그 타임에 이미 예약된 인원 */
  count: number;
}

export interface SaturdayOption {
  date: string;
  slots: SaturdaySlot[];
}

export interface MakeupSuggestion {
  /** 결석한 수업의 코드. 진도가 정해지지 않았으면 null */
  code: string | null;
  /** 코드를 못 찾은 이유 */
  codeNote: string | null;
  weekday: WeekdayOption[];
  saturday: SaturdayOption[];
  /** 이번 수업월에 이미 보강한 기록 설명(없으면 null) */
  monthlyLimit: string | null;
}

/** 그날 그 반에 오는 인원: 배정 − 결석 + 보강 학생 + 체험 */
export function dayHeadcount(roster: RosterData, classId: string, date: string): number {
  const absent = new Set(roster.absences.filter((a) => a.date === date && a.classId === classId).map((a) => a.studentId));
  const ids = new Set(classMembersOn(roster, classId, date).map((s) => s.id));
  for (const g of roster.classGuests) if (g.date === date && g.classId === classId) ids.add(g.studentId);
  for (const a of absent) ids.delete(a);
  const trials = roster.trialLessons.filter((t) => t.date === date && t.classId === classId).length;
  return ids.size + trials;
}

const cellOf = (days: DayCell[]) => new Map(days.map((d) => [d.date, d]));

export function suggestMakeup(
  data: AppData,
  roster: RosterData,
  settings: CurriculumSettings,
  absence: AbsenceRef,
  today: string,
): MakeupSuggestion {
  const absentClass = roster.classes.find((c) => c.id === absence.classId);
  const monthFrom = addDays(monthStart(monthOf(absence.date)), -40);
  const to = addDays(today, SUGGEST_DAYS);
  const sched = scheduleFor(data, { from: monthFrom < absence.date ? monthFrom : absence.date, to: addDays(monthEnd(monthOf(absence.date)), 40) > to ? addDays(monthEnd(monthOf(absence.date)), 40) : to });
  const cells = cellOf(sched.days);

  // 결석한 수업의 코드
  const absentCell = cells.get(absence.date);
  const session = absentCell?.status === 'session' && absentClass && absentCell.weekday === absentClass.weekday ? absentCell.session : null;
  let code: string | null = null;
  let codeNote: string | null = null;
  if (!absentClass) codeNote = '결석한 반을 찾을 수 없어요.';
  else if (!session) codeNote = '그날은 수업 일정을 찾을 수 없어요.';
  else {
    const r = codeFor(anchorsOf(roster, absentClass.id), session, settings);
    if (r.kind === 'code') code = r.code;
    else codeNote = '이 반의 진도(수업 코드)가 정해지지 않아서 같은 진도 반을 찾을 수 없어요.';
  }
  const courseMonth = session?.courseMonth ?? null;

  // 1) 같은 코드를 수업하는 다른 반
  const weekday: WeekdayOption[] = [];
  if (code && absentClass) {
    const first = today > absence.date ? today : addDays(absence.date, 1);
    const hasGuest = new Set(roster.classGuests.filter((g) => g.studentId === absence.studentId).map((g) => `${g.date}|${g.classId}`));
    for (let d = first; d <= to; d = addDays(d, 1)) {
      if (d <= absence.date) continue;
      const cell = cells.get(d);
      if (!cell || cell.status !== 'session' || !cell.session) continue;
      for (const c of roster.classes) {
        if (c.id === absence.classId || c.weekday !== cell.weekday || !isClassOpenOn(c, d)) continue;
        const r = codeFor(anchorsOf(roster, c.id), cell.session, settings);
        if (r.kind !== 'code' || r.code !== code) continue;
        if (classMembersOn(roster, c.id, d).some((s) => s.id === absence.studentId) || hasGuest.has(`${d}|${c.id}`)) continue;
        const count = dayHeadcount(roster, c.id, d);
        if (count >= SUGGEST_MAX_HEADCOUNT) continue;
        weekday.push({ date: d, classId: c.id, className: classDisplayName(c, d), startTime: c.startTime, count });
      }
    }
    weekday.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  }

  // 2) 토요 보강데이: 결석한 달(오늘 이후), 없으면 다음 달
  const saturday: SaturdayOption[] = [];
  const baseYm = monthOf(absence.date > today ? absence.date : today);
  for (const ym of [monthOf(absence.date), baseYm, monthOf(addDays(monthEnd(baseYm), 1))].filter((m, i, a) => a.indexOf(m) === i)) {
    const days = makeupDaysIn(data, ym).filter((d) => d >= today);
    for (const date of days) {
      saturday.push({
        date,
        slots: makeupSlots().map((time) => ({ time, count: roster.makeupBookings.filter((b) => b.date === date && b.startTime === time).length })),
      });
    }
    if (saturday.length > 0) break;
  }

  // 3) 이번 수업월에 이미 보강한 기록
  const monthlyLimit = monthlyMakeupNote(roster, cells, absence.studentId, courseMonth, monthOf(absence.date));
  return { code, codeNote, weekday, saturday, monthlyLimit };
}

/** 같은 수업월에 이미 보강한 기록이 있으면 설명. 토요 보강은 날짜의 달이 수업월 이름과 같을 때로 본다 */
export function monthlyMakeupNote(
  roster: Pick<RosterData, 'classGuests' | 'makeupBookings'>,
  cells: Map<string, DayCell>,
  studentId: string,
  courseMonth: string | null,
  fallbackMonth: string,
): string | null {
  const cm = courseMonth ?? fallbackMonth;
  const dates: string[] = [];
  for (const g of roster.classGuests) {
    if (g.studentId !== studentId) continue;
    const m = cells.get(g.date)?.session?.courseMonth ?? monthOf(g.date);
    if (m === cm) dates.push(g.date);
  }
  for (const b of roster.makeupBookings) if (b.studentId === studentId && monthOf(b.date) === cm) dates.push(b.date);
  if (dates.length === 0) return null;
  const list = [...new Set(dates)].sort().map((d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`).join(', ');
  return `이번 ${Number(cm.slice(5))}월 진도에 이미 보강한 기록이 있어요(${list}). 보강은 월 1회라서 선생님이 확인해 주세요. (막지는 않아요)`;
}

/** 보강 학생을 그날 그 반에 넣는 변경 */
export const planAddGuest = (date: string, classId: string, studentId: string) => ({ upsert: { classGuests: [{ date, classId, studentId }] } });

export type { ClassRow };
