// 실제 시간표에서 반을 "날짜부터" 다른 요일·시각으로 옮기는 계획(PROMPTS_26 T2). 순수 함수.
//
// 방법(반 편성 적용과 같은 방식): 반은 시각이 곧 정체라서 한 줄을 고치지 않고 둘로 나눈다.
//  - 기존 반: closedOn = 고른 날(이 날부터 수업 없음). 그 전 출석·브리핑·결석 기록은 그대로 남는다.
//  - 새 반: openedOn = 고른 날, 같은 학년·별칭·메모·수업 길이, 새 요일·시각.
//  - 재원 아이: 기존 배정은 고른 날 전날까지(endDate), 새 배정은 고른 날부터 이어 붙인다. 이미 예약된(고른 날 이후 시작) 배정은 새 반으로 바꾼다.
//  - 진도 기준점: 기존 반 것을 새 반에 모두 복사(수업월 기준이라 날짜가 겹치지 않는 두 반이 같은 진도를 이어 간다).
//  - 고른 날 이후의 베이직 수업 계획·체험수업·결석·보강: 요일이 같을 때만 새 반으로 옮긴다(요일이 바뀌면 날짜가 안 맞아 기존 반에 남김).
// 같은 반이 같은 날 두 번 나오지 않는다: 기존 반은 고른 날부터, 새 반은 고른 날부터라 겹치지 않는다.
import { isClassOpenOn, toMinutes } from '../../../engine/classTime.ts';
import { addDays } from '../../../engine/dates.ts';
import { newId, type ClassRow, type RosterChange, type RosterData } from '../../../storage/rosterTypes.ts';
import { findSlot } from './boardModel.ts';

export interface MovePlan {
  ok: boolean;
  /** 막는 까닭(ok가 false일 때) */
  error: string | null;
  /** 옮기는 아이 수(고른 날에 이 반에 있는 아이) */
  headcount: number;
  newClassId: string;
  change: RosterChange;
  /** 요일이 바뀌어 기존 반에 남기는 기록 안내(없으면 null) */
  note: string | null;
}

/** 놓을 자리가 다른 반과 겹치지 않는가(실제 시간표: 겹치면 막는다) */
export function slotIsFree(others: { startMin: number; minutes: number }[], startMin: number, minutes: number): boolean {
  return findSlot(others, startMin, minutes) === startMin;
}

const none = (n: number) => n === 0;

export function planClassMove(args: {
  roster: RosterData;
  classId: string;
  weekday: number;
  startTime: string;
  /** 이 날부터 새 시각 */
  from: string;
  today: string;
  /** 반의 수업 길이(분). 겹침 검사용 */
  minutes: (c: ClassRow) => number;
}): MovePlan {
  const { roster, classId, weekday, startTime, from, today } = args;
  const old = roster.classes.find((c) => c.id === classId);
  const fail = (error: string): MovePlan => ({ ok: false, error, headcount: 0, newClassId: '', change: {}, note: null });
  if (!old) return fail('반을 찾을 수 없어요');
  if (from < today) return fail('오늘보다 앞선 날짜는 고를 수 없어요');
  if (old.openedOn && from <= old.openedOn) return fail('반이 시작한 날보다 뒤로 골라 주세요');
  if (old.closedOn && from >= old.closedOn) return fail('이미 문을 닫는 날 이후예요');
  if (old.weekday === weekday && old.startTime === startTime) return fail('같은 자리예요');

  // 겹침: 고른 날에 운영하는 다른 반(그날 이후 개설 예정인 반 포함)
  const others = roster.classes
    .filter((c) => c.id !== classId && c.weekday === weekday && isClassOpenOnOrLater(c, from))
    .map((c) => ({ startMin: toMinutes(c.startTime), minutes: args.minutes(c) }));
  if (!slotIsFree(others, toMinutes(startTime), args.minutes(old))) return fail('다른 반과 겹쳐요');

  const newId_ = newId();
  const dayBefore = addDays(from, -1);
  const sameWeekday = old.weekday === weekday;
  const upsert: NonNullable<RosterChange['upsert']> = {};
  const remove: NonNullable<RosterChange['remove']> = {};

  upsert.classes = [
    { ...old, closedOn: from },
    {
      id: newId_,
      weekday: weekday as ClassRow['weekday'],
      startTime,
      gradeCode: old.gradeCode,
      gradeBasisYear: old.gradeBasisYear,
      alias: old.alias,
      openedOn: from,
      closedOn: old.closedOn,
      memo: old.memo,
      lessonMinutes: old.lessonMinutes,
      minutesFrom: old.minutesFrom ?? null,
      minutesTo: old.minutesTo ?? null,
    },
  ];

  // 배정
  const enr: RosterData['enrollments'] = [];
  const members = new Set<string>();
  for (const e of roster.enrollments.filter((x) => x.classId === classId)) {
    const covers = e.startDate < from && (!e.endDate || e.endDate >= from);
    if (covers) {
      enr.push({ ...e, endDate: dayBefore });
      enr.push({ id: newId(), studentId: e.studentId, classId: newId_, startDate: from, endDate: e.endDate });
      members.add(e.studentId);
    } else if (e.startDate >= from) {
      enr.push({ ...e, classId: newId_ });
      members.add(e.studentId);
    }
  }
  if (enr.length) upsert.enrollments = enr;

  // 진도 기준점은 모두 복사
  const anchors = roster.progressAnchors.filter((a) => a.classId === classId).map((a) => ({ ...a, id: newId(), classId: newId_ }));
  if (anchors.length) upsert.progressAnchors = anchors;

  // 고른 날 이후 기록: 요일이 같을 때만 새 반으로
  let note: string | null = null;
  const basic = roster.basicLessons.filter((b) => b.classId === classId && b.date >= from);
  const trials = roster.trialLessons.filter((t) => t.classId === classId && t.date >= from);
  const abs = roster.absences.filter((a) => a.classId === classId && a.date >= from);
  const guests = roster.classGuests.filter((g) => g.classId === classId && g.date >= from);
  if (sameWeekday) {
    if (basic.length) upsert.basicLessons = basic.map((b) => ({ ...b, classId: newId_ }));
    if (trials.length) upsert.trialLessons = trials.map((t) => ({ ...t, classId: newId_ }));
    if (abs.length) {
      remove.absences = abs;
      upsert.absences = abs.map((a) => ({ ...a, classId: newId_ }));
    }
    if (guests.length) {
      remove.classGuests = guests;
      upsert.classGuests = guests.map((g) => ({ ...g, classId: newId_ }));
    }
  } else if (!none(basic.length + trials.length + abs.length + guests.length)) {
    note = '요일이 바뀌어, 고른 날 이후의 베이직 수업 계획·체험수업·결석·보강 기록은 기존 반에 남아요.';
  }

  return { ok: true, error: null, headcount: members.size, newClassId: newId_, change: { upsert, remove }, note };
}

/** 그날 운영 중이거나 그날 이후에 열 반 */
function isClassOpenOnOrLater(c: ClassRow, date: string): boolean {
  if (isClassOpenOn(c, date)) return true;
  return !!c.openedOn && c.openedOn > date && (!c.closedOn || c.closedOn > c.openedOn);
}
