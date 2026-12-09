// 반편성 연습판 조작(순수 함수, PROMPTS_26). 화면은 이 함수로 다음 상태를 만들고 저장한다.
import { snapTo10, liveClasses, type SimDraft } from '../../engine/simulator/index.ts';
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';
import type { Weekday } from '../../engine/types.ts';
import { newId, type RosterData, type SimClassRow, type SimMemberRow } from '../../storage/rosterTypes.ts';
import { findSlot, gradePatch, simMinutes } from '../roster/board/boardModel.ts';
import { deleteNewClass, removeClass, updateClass } from './simOps.ts';

/** 그 요일의 다른 반이 차지한 시각 */
export function occupiedOn(d: Pick<SimDraft, 'classes'>, weekday: number, exceptId?: string) {
  return liveClasses(d)
    .filter((c) => c.weekday === weekday && c.id !== exceptId)
    .map((c) => ({ startMin: toMinutes(c.startTime), minutes: simMinutes(c) }));
}

/** 새 반: 빈 곳을 누른 시각에 50분 반(학년 없음). 위 반과 겹치면 그 반 끝으로 붙고, 아래 반과 겹치면 null */
export function addBoardClass(d: SimDraft, weekday: Weekday, startMin: number): { next: SimDraft; id: string } | null {
  const at = findSlot(occupiedOn(d, weekday), startMin, 50, { lowerOverlapFails: true });
  if (at === null) return null;
  const id = newId();
  const row: SimClassRow = {
    id,
    draftId: d.draft.id,
    sourceClassId: null,
    weekday,
    startTime: fromMinutes(at),
    gradeCode: null,
    gradeBasisYear: null,
    alias: null,
    memo: null,
    removed: false,
    mergedInto: null,
    startStage: null,
    startUnit: null,
    lessonMinutes: 50,
    minutesFrom: null,
    minutesTo: null,
  };
  return { next: { ...d, classes: [...d.classes, row] }, id };
}

/** 끌어 옮기기: 놓은 곳이 겹치면 그 반 바로 아래, 그래도 안 되면 null(원래 자리) */
export function dropBoardClass(d: SimDraft, id: string, weekday: Weekday, startMin: number): SimDraft | null {
  const c = d.classes.find((x) => x.id === id);
  if (!c) return null;
  const at = findSlot(occupiedOn(d, weekday, id), startMin, simMinutes(c));
  if (at === null) return null;
  return updateClass(d, id, { weekday, startTime: snapTo10(fromMinutes(at)), removed: false });
}

/** 반 지우기: 시안에서 만든 반은 지우고, 원래 있던 반은 시안에서 빼놓는다(숨김, 데이터는 남는다) */
export function eraseBoardClass(d: SimDraft, id: string): SimDraft {
  const c = d.classes.find((x) => x.id === id);
  return c?.sourceClassId ? removeClass(d, id) : deleteNewClass(d, id);
}

export const setBoardLength = (d: SimDraft, id: string, minutes: number): SimDraft =>
  updateClass(d, id, { lessonMinutes: minutes, minutesFrom: null, minutesTo: null });

export const setBoardGrade = (d: SimDraft, id: string, displayCode: number, viewDate: string): SimDraft =>
  updateClass(d, id, gradePatch(displayCode, viewDate));

/** 이름들을 반에 넣는다(글자로) */
export function addBoardNames(d: SimDraft, classId: string, names: string[]): SimDraft {
  const rows: SimMemberRow[] = names.map((tempName) => ({
    id: newId(),
    draftId: d.draft.id,
    simClassId: classId,
    studentId: null,
    waitlistId: null,
    tempName,
    tag: 'new',
    memo: null,
  }));
  return { ...d, members: [...d.members, ...rows] };
}

export const dropBoardMember = (d: SimDraft, memberId: string): SimDraft => ({ ...d, members: d.members.filter((m) => m.id !== memberId) });

/** 시안 아이의 화면 글자: 재원생·대기자는 그 이름, 아니면 적은 이름 */
export function memberText(m: Pick<SimMemberRow, 'studentId' | 'waitlistId' | 'tempName'>, roster: Pick<RosterData, 'students' | 'waitlist'>): string {
  if (m.studentId) return roster.students.find((s) => s.id === m.studentId)?.name ?? '(이름 없음)';
  if (m.waitlistId) return roster.waitlist.find((w) => w.id === m.waitlistId)?.name ?? '(이름 없음)';
  return m.tempName ?? '(이름 없음)';
}

/** 화면에 보이는 반의 아이(퇴원 예정 태그는 인원에 안 센다 → 숨긴다) */
export const visibleMembers = (d: Pick<SimDraft, 'members'>, classId: string) => d.members.filter((m) => m.simClassId === classId && m.tag !== 'leaving');
