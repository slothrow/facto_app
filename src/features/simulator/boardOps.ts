// 반편성 연습판 조작(순수 함수, PROMPTS_26). 화면은 이 함수로 다음 상태를 만들고 저장한다.
import { snapTo10, liveClasses, type SimDraft } from '../../engine/simulator/index.ts';
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';
import type { Weekday } from '../../engine/types.ts';
import { newId, type RosterData, type SimClassRow, type SimMemberRow } from '../../storage/rosterTypes.ts';
import { findSlot, gradePatch, simMinutes, splitNames } from '../roster/board/boardModel.ts';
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

/** 반 안 이름 순서: sortOrder 오름차순, 없는 아이는 만든 순 자리(배열 순서)를 번호로 쓴다 */
export function orderedMembers(d: Pick<SimDraft, 'members'>, classId: string): SimMemberRow[] {
  return d.members
    .filter((m) => m.simClassId === classId)
    .map((m, i) => ({ m, k: m.sortOrder ?? i }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.m);
}

const newMember = (d: SimDraft, classId: string, tempName: string, sortOrder: number): SimMemberRow => ({
  id: newId(),
  draftId: d.draft.id,
  simClassId: classId,
  studentId: null,
  waitlistId: null,
  tempName,
  tag: 'new',
  memo: null,
  sortOrder,
});

/** 한 반의 순서를 0..n-1로 굳혀 저장하고, 나머지 아이는 그대로 둔다 */
function withOrder(d: SimDraft, list: SimMemberRow[]): SimDraft {
  const num = new Map(list.map((m, i) => [m.id, i]));
  return { ...d, members: d.members.map((m) => (num.has(m.id) ? { ...m, sortOrder: num.get(m.id)! } : m)) };
}

/** 이름들을 반에 넣는다(글자로). 새 아이는 그 반 맨 뒤 번호 */
export function addBoardNames(d: SimDraft, classId: string, names: string[]): SimDraft {
  const cur = orderedMembers(d, classId);
  const base = withOrder(d, cur);
  const rows = names.map((t, i) => newMember(d, classId, t, cur.length + i));
  return { ...base, members: [...base.members, ...rows] };
}

/**
 * 이름표 고치기(M3): 그 아이 글자만 바꾸고 순서는 그대로. 빈 글자면 빼기, 쉼표가 있으면 앞은 이 아이, 뒤는 그 다음 자리에 새 아이로.
 */
export function editBoardName(d: SimDraft, memberId: string, text: string): SimDraft {
  const m = d.members.find((x) => x.id === memberId);
  if (!m) return d;
  const parts = splitNames(text);
  const cur = orderedMembers(d, m.simClassId);
  if (parts.length === 0) return dropBoardMember(d, memberId);
  const idx = cur.findIndex((x) => x.id === memberId);
  const edited: SimMemberRow = { ...m, studentId: null, waitlistId: null, tempName: parts[0] };
  const extra = parts.slice(1).map((t) => newMember(d, m.simClassId, t, 0));
  const list = [...cur.slice(0, idx), edited, ...extra, ...cur.slice(idx + 1)];
  const rest = d.members.filter((x) => x.simClassId !== m.simClassId);
  return withOrder({ ...d, members: [...rest, ...list] }, list);
}

/** 순서 바꾸기(M4): ids 순서대로 저장 */
export function reorderBoardNames(d: SimDraft, classId: string, ids: string[]): SimDraft {
  const cur = orderedMembers(d, classId);
  const byId = new Map(cur.map((m) => [m.id, m]));
  const list = [...ids.map((i) => byId.get(i)).filter((x): x is SimMemberRow => !!x), ...cur.filter((m) => !ids.includes(m.id))];
  return withOrder(d, list);
}

export const dropBoardMember = (d: SimDraft, memberId: string): SimDraft => ({ ...d, members: d.members.filter((m) => m.id !== memberId) });

/** 시안 아이의 화면 글자: 재원생·대기자는 그 이름, 아니면 적은 이름 */
export function memberText(m: Pick<SimMemberRow, 'studentId' | 'waitlistId' | 'tempName'>, roster: Pick<RosterData, 'students' | 'waitlist'>): string {
  if (m.studentId) return roster.students.find((s) => s.id === m.studentId)?.name ?? '(이름 없음)';
  if (m.waitlistId) return roster.waitlist.find((w) => w.id === m.waitlistId)?.name ?? '(이름 없음)';
  return m.tempName ?? '(이름 없음)';
}

/** 화면에 보이는 반의 아이(퇴원 예정 태그는 인원에 안 센다 → 숨긴다) */
export const visibleMembers = (d: Pick<SimDraft, 'members'>, classId: string) => orderedMembers(d, classId).filter((m) => m.tag !== 'leaving');
