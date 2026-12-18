// 반편성 연습판·실제 시간표가 같이 쓰는 계산(순수 함수). PROMPTS_26.
import { toMinutes, fromMinutes, maxClassMinutes } from '../../../engine/classTime.ts';
import { schoolYearOf, gradeLabel, classGradeCodeOn } from '../../../engine/grade.ts';
import { newId, type RosterData, type SimClassRow, type SimDraftRow, type SimMemberRow } from '../../../storage/rosterTypes.ts';
import { isClassOpenOn } from '../../../engine/classTime.ts';
import { classMembersOn, compareClasses, studentGradeLabel } from '../rosterModel.ts';
import { takeSnapshot, type SimDraft } from '../../../engine/simulator/index.ts';

export interface Occupied {
  startMin: number;
  minutes: number;
}

/** 하루 끝(23:00). 이 밖으로는 놓지 않는다 */
export const DAY_END_MIN = 23 * 60;

const overlaps = (a: Occupied, b: Occupied) => a.startMin < b.startMin + b.minutes && b.startMin < a.startMin + a.minutes;

/**
 * 놓을 자리 찾기. 겹치지 않으면 그대로, 겹치면 겹친 반 바로 아래(그 반 끝 시각)로 내려 붙는다.
 * 내려간 자리도 겹치면 한 번 더 내려가 보고, 끝내 안 되면 null(자리 없음).
 * lowerFirst=false(새 반 만들기): 아래 반과 겹치면(내려 붙일 수 없는 경우) 만들지 않는다.
 */
export function findSlot(others: Occupied[], startMin: number, minutes: number, opts: { lowerOverlapFails?: boolean } = {}): number | null {
  let start = startMin;
  for (let guard = 0; guard <= others.length + 1; guard++) {
    const me = { startMin: start, minutes };
    if (start < 0 || start + minutes > DAY_END_MIN) return null;
    const hit = others.filter((o) => overlaps(me, o)).sort((a, b) => a.startMin - b.startMin)[0];
    if (!hit) return start;
    if (opts.lowerOverlapFails && hit.startMin > start) return null;
    start = hit.startMin + hit.minutes;
  }
  return null;
}

/** 쉼표(,，、)·줄바꿈으로 이름 나누기. 띄어쓰기는 나누지 않는다. 빈 이름은 버린다 */
export function splitNames(input: string): string[] {
  return input
    .split(/[,，、\n]/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter((s) => s.length > 0);
}

/** 새 시안 이름: 같은 앞부분의 "○안" 글자 다음 글자("2026 시안 A안" → "2026 시안 B안") */
export function nextDraftName(existing: string[], from?: string): string {
  const re = /^(.*?)([A-Z])안$/;
  const base = from ? re.exec(from.trim()) : null;
  const prefix = base ? base[1] : '시안 ';
  let max = base ? base[2].charCodeAt(0) : 'A'.charCodeAt(0) - 1;
  for (const n of existing) {
    const m = re.exec(n.trim());
    if (m && m[1] === prefix && m[2].charCodeAt(0) > max) max = m[2].charCodeAt(0);
  }
  if (max >= 'Z'.charCodeAt(0)) return `${prefix}${existing.length + 1}안`;
  return `${prefix}${String.fromCharCode(max + 1)}안`;
}

/** 시안의 새 이름이 겹치지 않게 */
export const uniqueName = (existing: string[], want: string) => (existing.includes(want) ? `${want} (${existing.length + 1})` : want);

const emptyClass = (draftId: string, weekday: number, startTime: string): SimClassRow => ({
  id: newId(),
  draftId,
  sourceClassId: null,
  weekday: weekday as SimClassRow['weekday'],
  startTime,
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
});

const baseDraftRow = (name: string, baseDate: string, now: string, sourceDraftId: string | null): SimDraftRow => ({
  id: newId(),
  name,
  baseDate,
  sourceDraftId,
  status: 'editing',
  gradeView: 'current',
  memo: null,
  editedAt: now,
  appliedAt: null,
  appliedSummary: null,
  baseSnapshot: { classes: [], members: [] },
});

/** 빈 시간표: 월~금 3:30 · 4:30 · 5:30 50분 빈 반 3개씩(학년 없음) = 15반 */
export function emptyDraft(name: string, baseDate: string, now: string): SimDraft {
  const draft = baseDraftRow(name, baseDate, now, null);
  const classes: SimClassRow[] = [];
  for (const wd of [1, 2, 3, 4, 5]) for (const t of ['15:30', '16:30', '17:30']) classes.push(emptyClass(draft.id, wd, t));
  return { draft, classes, members: [] };
}

/** 지금 시간표 복사: 오늘 운영 중인 반 + 아이 이름 글자(같은 이름이 둘 이상이면 학년 글자를 붙여 구분) */
export function draftFromRealText(
  roster: Pick<RosterData, 'classes' | 'enrollments' | 'students'>,
  baseDate: string,
  name: string,
  now: string,
): SimDraft {
  const draft = { ...baseDraftRow(name, baseDate, now, null), baseSnapshot: takeSnapshot(roster, baseDate) };
  const classes: SimClassRow[] = [];
  const members: SimMemberRow[] = [];
  const open = roster.classes.filter((c) => isClassOpenOn(c, baseDate)).sort(compareClasses);
  const all = open.flatMap((c) => classMembersOn(roster, c.id, baseDate));
  const nameCount = new Map<string, number>();
  for (const s of all) nameCount.set(s.name, (nameCount.get(s.name) ?? 0) + 1);
  for (const c of open) {
    const id = newId();
    classes.push({
      id,
      draftId: draft.id,
      sourceClassId: c.id,
      weekday: c.weekday,
      startTime: c.startTime,
      gradeCode: c.gradeCode,
      gradeBasisYear: c.gradeBasisYear,
      alias: c.alias,
      memo: c.memo ?? null,
      removed: false,
      mergedInto: null,
      startStage: null,
      startUnit: null,
      lessonMinutes: c.lessonMinutes ?? 50,
      minutesFrom: c.minutesFrom ?? null,
      minutesTo: c.minutesTo ?? null,
    });
    let order = 0;
    for (const s of classMembersOn(roster, c.id, baseDate)) {
      const dup = (nameCount.get(s.name) ?? 0) > 1;
      members.push({
        id: newId(),
        draftId: draft.id,
        simClassId: id,
        studentId: null,
        waitlistId: null,
        tempName: dup ? `${s.name} ${studentGradeLabel(s, baseDate)}` : s.name,
        tag: 'keep',
        memo: null,
        sortOrder: order++,
      });
    }
  }
  return { draft, classes, members };
}

/** 마지막으로 고친 시안(edited_at 최신). 열면 이 시안이 바로 뜬다 */
export function latestDraftId(drafts: Pick<SimDraftRow, 'id' | 'editedAt'>[]): string | null {
  return [...drafts].sort((a, b) => b.editedAt.localeCompare(a.editedAt))[0]?.id ?? null;
}

/** 시안 반의 수업 길이(분) */
export const simMinutes = (c: Pick<SimClassRow, "startTime"> & Parameters<typeof maxClassMinutes>[0]) => maxClassMinutes(c);

/** 학년 선택 버튼 코드(5세~초3) */
export const BOARD_GRADES = [4, 5, 6, 7, 8, 9] as const;
export const boardGradeLabel = (code: number) => gradeLabel(code);

/** 화면에서 고른 학년 → 반에 저장할 값(오늘 학년도 기준) */
export const gradePatch = (display: number, date: string) => ({ gradeCode: display, gradeBasisYear: schoolYearOf(date) });

export { fromMinutes, toMinutes, classGradeCodeOn };

/** "이번 주부터 / 다음 주부터 / 12/21 주부터" — 월요일 기준 주 차이 */
export function weekFromLabel(date: string, today: string, mondayOf: (d: string) => string): string {
  const a = mondayOf(date);
  const b = mondayOf(today);
  if (a === b) return '이번 주부터';
  const diff = (Date.parse(a) - Date.parse(b)) / 86400000;
  if (diff === 7) return '다음 주부터';
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))} 주부터`;
}

/** "이도현" + "을/를" */
export function eulReul(name: string): string {
  const c = name.trim().slice(-1).charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 === 0 ? '를' : '을';
  return '을(를)';
}

/** 폰 끌기: 누른 채 이만큼(ms) 가만히 있으면 끌기 시작 */
export const TOUCH_HOLD_MS = 250;
/** 이 거리(px) 안의 흔들림은 가만히 있는 것으로 본다 */
export const TOUCH_SLOP = 10;

/**
 * 폰 끌기 흐름(B1). touchmove가 올 때마다 다음에 할 일을 정한다.
 * - 끌기 중이면 계속 끈다(스크롤 막기)
 * - 선택된 반(immediate)은 기다림 없이, 움직이면 바로 시작
 * - 그 밖의 반은 0.25초 기다리는 중(waited=false)에 움직이면 끌기를 포기하고 화면 스크롤에 맡긴다
 */
export function touchStep(s: { active: boolean; immediate: boolean; moved: number; waited: boolean }): 'drag' | 'start' | 'abort' | 'wait' {
  if (s.active) return 'drag';
  if (s.immediate) return s.moved > TOUCH_SLOP ? 'start' : 'wait';
  if (!s.waited) return s.moved > TOUCH_SLOP ? 'abort' : 'wait';
  return 'wait';
}

/**
 * 반편성 격자 범위(분, B5): 그 시안의 가장 이른 반 30분 전 ~ 가장 늦은 반 끝 30분 뒤(반이 없으면 3:00~7:00).
 * extraHours = [▲ 더 이른 시각]을 누른 횟수(1시간씩 위로, 6:00보다 이르게는 안 늘어난다)
 */
export function boardRange(classes: { startTime: string; minutes: number }[], extraHours = 0): { start: number; end: number } {
  let start = 15 * 60;
  let end = 19 * 60;
  if (classes.length) {
    start = Math.floor((Math.min(...classes.map((c) => toMinutes(c.startTime))) - 30) / 30) * 30;
    end = Math.ceil((Math.max(...classes.map((c) => toMinutes(c.startTime) + c.minutes)) + 30) / 30) * 30;
  }
  return { start: Math.max(6 * 60, start - extraHours * 60), end };
}
