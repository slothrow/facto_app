// 반·학생 화면에서 쓰는 계산(순수 함수). 화면 코드와 분리해서 테스트한다.
import { CLASS_MINUTES, checkClassTime, fromMinutes, isClassActive, isClassOpenOn, maxClassMinutes, shortTime, toMinutes, type LessonLength } from '../../engine/classTime.ts';
import { classGradeCodeOn, gradeCodeOn, gradeLabel } from '../../engine/grade.ts';
import type { ClassRow, EnrollmentRow, RosterData, StudentRow } from '../../storage/rosterTypes.ts';

export const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
export const CLASS_WEEKDAYS = [1, 2, 3, 4, 5] as const;
/** 기본 정원. 확인 후 5명까지 */
export const CAPACITY = 4;
export const CAPACITY_MAX = 5;
export const MIN_HEADCOUNT = 2;

export const classGradeLabel = (cls: ClassRow, date: string) => gradeLabel(classGradeCodeOn(cls, date));

/** 예: "화 4:30 초2" (+ 별칭) */
export function classDisplayName(cls: ClassRow, date: string): string {
  const base = `${WEEKDAY_NAMES[cls.weekday]} ${shortTime(cls.startTime)} ${classGradeLabel(cls, date)}`;
  return cls.alias ? `${base} ${cls.alias}` : base;
}

/** 반의 수업 길이를 알려 주는 함수. 안 주면 가장 긴 길이(기간 한정이어도 긴 쪽)로 본다 */
export type ClassLike = Pick<ClassRow, 'startTime'> & LessonLength & { weekday?: number };
export type LengthOf = (cls: ClassLike) => number;
const nominalLength: LengthOf = (c) => maxClassMinutes(c);

/** 수업이 끝나는 시각. lengthOf로 그날의 실제 길이를 넘긴다 */
export const classEndTime = (cls: ClassLike, lengthOf: LengthOf = nominalLength) =>
  fromMinutes(toMinutes(cls.startTime) + lengthOf(cls));

/** 공부방 기본 수업 시간(사진의 시간표 기준). 반이 없어도 시간표에 줄을 보여 준다 */
export const STANDARD_SLOTS = ['13:30', '14:30', '15:30', '16:30', '17:30'];

/** 시간표 세로 범위(분): 기본 1:30~6:20, 그 밖의 반이 있으면 넓힌다 */
export function timetableRange(
  classes: ClassLike[],
  lengthOf: LengthOf = nominalLength,
): { start: number; end: number } {
  const starts = classes.map((c) => toMinutes(c.startTime));
  const first = toMinutes(STANDARD_SLOTS[0]);
  const last = toMinutes(STANDARD_SLOTS[STANDARD_SLOTS.length - 1]) + CLASS_MINUTES;
  return { start: Math.min(first, ...starts), end: Math.max(last, ...classes.map((c) => toMinutes(c.startTime) + lengthOf(c))) };
}

/** 그 요일에서 반과 겹치지 않는 기본 시간(빈칸 표시용) */
export function freeStandardSlots(dayClasses: ClassLike[], lengthOf: LengthOf = nominalLength): string[] {
  return STANDARD_SLOTS.filter((t) =>
    dayClasses.every((c) => {
      const a = toMinutes(t);
      const b = toMinutes(c.startTime);
      return a + CLASS_MINUTES <= b || b + lengthOf(c) <= a;
    }),
  );
}

/** 앞으로 시간표가 바뀌는 날짜(개설·폐반 예정일). 반 편성 적용 후 "그날부터" 시간표 보기용 */
export function timetableChangeDates(classes: Pick<ClassRow, 'openedOn' | 'closedOn'>[], today: string, max = 4): string[] {
  const set = new Set<string>();
  for (const c of classes) {
    if (c.openedOn && c.openedOn > today) set.add(c.openedOn);
    if (c.closedOn && c.closedOn > today) set.add(c.closedOn);
  }
  return [...set].sort().slice(0, max);
}

/**
 * 시간표에 보일 반.
 * - 날짜를 고르면(asOf): 그날 운영 중인 반
 * - 지금: 오늘 운영 중인 반 + 개설 예정인 반(단, 지금 반과 시간이 겹치는 예정 반 = 옮겨 갈 반은 그날 보기에서만)
 */
export function timetableClasses(classes: ClassRow[], today: string, asOf?: string): ClassRow[] {
  if (asOf) return classes.filter((c) => isClassOpenOn(c, asOf)).sort(compareClasses);
  const open = classes.filter((c) => isClassOpenOn(c, today));
  const future = classes.filter((c) => c.openedOn && c.openedOn > today && isClassActive(c, today));
  const fits = future.filter((f) => checkClassTime(f, open, today).conflicts.length === 0);
  return [...open, ...fits].sort(compareClasses);
}

export const compareClasses = (a: ClassRow, b: ClassRow) =>
  a.weekday - b.weekday || toMinutes(a.startTime) - toMinutes(b.startTime);

// ---------------------------------------------------------------
// 배정·상태
// ---------------------------------------------------------------

export const enrollmentCovers = (e: EnrollmentRow, date: string) => e.startDate <= date && (!e.endDate || date <= e.endDate);

/** 그 날짜의 학생 상태 */
export function studentStatusOn(s: StudentRow, date: string): StudentRow['status'] {
  if (s.status === 'left') return !s.statusFrom || s.statusFrom <= date ? 'left' : 'active';
  if (s.status === 'paused') {
    const started = !s.statusFrom || s.statusFrom <= date;
    const ended = s.statusTo !== null && date > s.statusTo;
    return started && !ended ? 'paused' : 'active';
  }
  return 'active';
}

/** 그 날짜의 반 명단(SPEC 3.3): 그 날짜를 포함하는 배정 중 그날 재원인 학생 */
export function classMembersOn(roster: Pick<RosterData, 'enrollments' | 'students'>, classId: string, date: string): StudentRow[] {
  const byId = new Map(roster.students.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: StudentRow[] = [];
  for (const e of roster.enrollments) {
    if (e.classId !== classId || !enrollmentCovers(e, date) || seen.has(e.studentId)) continue;
    const s = byId.get(e.studentId);
    if (s && studentStatusOn(s, date) === 'active') {
      seen.add(s.id);
      out.push(s);
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

/**
 * 정원 계산용 인원: 오늘 이후에도 이어지는 배정(예정 포함) 중 퇴원하지 않은 학생 수.
 * 휴원 중인 학생도 자리를 차지한다고 본다.
 */
export function classHeadcount(roster: Pick<RosterData, 'enrollments' | 'students'>, classId: string, today: string): number {
  const byId = new Map(roster.students.map((s) => [s.id, s]));
  const ids = new Set<string>();
  for (const e of roster.enrollments) {
    if (e.classId !== classId || (e.endDate && e.endDate < today)) continue;
    const s = byId.get(e.studentId);
    if (s && s.status !== 'left') ids.add(s.id);
  }
  return ids.size;
}

/** 학생의 현재 배정(오늘 포함). 없으면 가장 가까운 예정 배정 */
export function currentEnrollment(enrollments: EnrollmentRow[], studentId: string, today: string): EnrollmentRow | null {
  const mine = enrollments.filter((e) => e.studentId === studentId && (!e.endDate || e.endDate >= today));
  return mine.find((e) => enrollmentCovers(e, today)) ?? mine.sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null;
}

export const studentGradeLabel = (s: StudentRow, date: string) => gradeLabel(gradeCodeOn(s, date));

// ---------------------------------------------------------------
// 반 경고
// ---------------------------------------------------------------

export interface ClassBadge {
  kind: 'few' | 'over' | 'tight' | 'gradeMismatch' | 'noGrade';
  text: string;
}

export function classBadges(roster: RosterData, cls: ClassRow, today: string): ClassBadge[] {
  if (!isClassActive(cls, today)) return [];
  const out: ClassBadge[] = [];
  const count = classHeadcount(roster, cls.id, today);
  if (count < MIN_HEADCOUNT) out.push({ kind: 'few', text: `${MIN_HEADCOUNT}명 미만` });
  if (count > CAPACITY) out.push({ kind: 'over', text: `정원 초과` });
  if (checkClassTime(cls, roster.classes, today).tight.length > 0) out.push({ kind: 'tight', text: '간격 10분 미만' });
  const classGrade = classGradeCodeOn(cls, today);
  if (classGrade === null) out.push({ kind: 'noGrade', text: '학년 미정' });
  const mismatch = classGrade !== null && classMembersOn(roster, cls.id, today).some((s) => {
    const g = gradeCodeOn(s, today);
    return g !== null && g !== classGrade;
  });
  if (mismatch) out.push({ kind: 'gradeMismatch', text: '학년 다른 학생' });
  return out;
}

// ---------------------------------------------------------------
// 시간표 탭(PROMPTS_19): 맨 아래 숫자 줄, 반 머리줄
// ---------------------------------------------------------------

/** 시간표 맨 아래 한 줄: "반 16 · 학생 49 · 빈자리 15 · 대기 2". 대기 = 진행 중인 대기자(문의·체험 예약·체험 완료) */
export function rosterSummary(
  roster: Pick<RosterData, 'students' | 'enrollments' | 'waitlist'>,
  classes: Pick<ClassRow, 'id'>[],
  today: string,
): { classes: number; students: number; vacancies: number; waiting: number } {
  const vacancies = classes.reduce((n, c) => n + Math.max(0, CAPACITY - classHeadcount(roster, c.id, today)), 0);
  const openStages = ['inquiry', 'trial_booked', 'trial_done'];
  return {
    classes: classes.length,
    students: roster.students.filter((s) => studentStatusOn(s, today) === 'active').length,
    vacancies,
    waiting: roster.waitlist.filter((w) => openStages.includes(w.stage)).length,
  };
}

/** 반 머리줄: 시작 시간("5:40")과 학년("초1", 없으면 ''), 인원("4/4")은 칸 아래 오른쪽. 50분이 아니면 아래 줄 왼쪽에 작은 "90분" */
export function classHeaderParts(
  cls: Pick<ClassRow, 'startTime'>,
  count: number,
  minutes: number,
  gradeCode: number | null = null,
): { time: string; grade: string; count: string; long: string | null } {
  return { time: shortTime(cls.startTime), grade: gradeCode === null ? '' : gradeLabel(gradeCode), count: `${count}/${CAPACITY}`, long: minutes !== CLASS_MINUTES ? `${minutes}분` : null };
}

/** 학생 목록 나누기: 재원 / 휴원 / 퇴원(맨 아래 접힘) */
export function splitStudentsByStatus(students: StudentRow[], today: string): { active: StudentRow[]; paused: StudentRow[]; left: StudentRow[] } {
  const byName = (a: StudentRow, b: StudentRow) => a.name.localeCompare(b.name, 'ko');
  const st = (s: StudentRow) => studentStatusOn(s, today);
  return {
    active: students.filter((s) => st(s) === 'active').sort(byName),
    paused: students.filter((s) => st(s) === 'paused').sort(byName),
    left: students.filter((s) => st(s) === 'left').sort(byName),
  };
}

/** 학생이 지금 다니는 반 요약: "화·목 3:30" (같은 시간이면 요일을 묶는다) */
export function classSummaryOf(roster: Pick<RosterData, 'enrollments' | 'classes'>, studentId: string, today: string): string {
  const mine = roster.enrollments
    .filter((e) => e.studentId === studentId && enrollmentCovers(e, today))
    .map((e) => roster.classes.find((c) => c.id === e.classId))
    .filter((c): c is ClassRow => Boolean(c));
  const byTime = new Map<string, number[]>();
  for (const c of mine) byTime.set(shortTime(c.startTime), [...(byTime.get(shortTime(c.startTime)) ?? []), c.weekday]);
  return [...byTime.entries()]
    .sort((a, b) => toMinutes(a[0].padStart(5, '0')) - toMinutes(b[0].padStart(5, '0')))
    .map(([t, wds]) => `${[...new Set(wds)].sort().map((w) => WEEKDAY_NAMES[w]).join('·')} ${t}`)
    .join(' / ');
}

// ---------------------------------------------------------------
// 시간표 블록 배치(PROMPTS_21 E1): 정원보다 학생이 많은 반은 그 블록만 세로로 늘려 이름을 전부 보여 준다.
// 늘어난 만큼 같은 요일 열의 아래 블록이 밀려 내려간다(다른 열은 그대로). 왼쪽 눈금과 어긋나도 이름이 다 보이는 게 우선.
// ---------------------------------------------------------------

export const NAME_LINE_PX = 16;
export const BLOCK_HEADER_PX = 18;
export const BLOCK_PAD_PX = 4;
/** "90분"+인원 아래 줄 */
export const BLOCK_LONG_PX = 13;

/** 이름 rows줄이 다 보이려면 필요한 블록 높이(px) */
export const neededBlockHeight = (rows: number, hasLongLabel: boolean, extraPx = 0): number => BLOCK_HEADER_PX + BLOCK_PAD_PX + rows * NAME_LINE_PX + extraPx + (hasLongLabel ? BLOCK_LONG_PX : 0);

export interface BlockInput {
  /** 시작 시각(분) */
  startMin: number;
  /** 수업 길이(분) */
  minutes: number;
  /** 보일 이름 줄 수(학생 + 들어올 예정) */
  rows: number;
  /** "90분 수업" 표시가 있는가(50분이 아닐 때) */
  hasLongLabel: boolean;
  /** 이름 아래 메모 줄 때문에 더 필요한 높이(px) */
  extraPx?: number;
}

export interface BlockPlace {
  top: number;
  height: number;
}

/**
 * 한 요일 열의 블록 위치(px). 기본 위치·높이 = 분 × unit, 이름이 안 들어가면 높이만 늘리고,
 * 늘어난 블록이 아래 블록과 겹치면 아래 블록을 그만큼 밀어 내린다. 시간순으로 넘긴다.
 */
export function layoutDayBlocks(blocks: BlockInput[], rangeStartMin: number, unit: number): { places: BlockPlace[]; bottom: number } {
  let prevBottom = 0;
  const places = blocks.map((b) => {
    const natural = (b.startMin - rangeStartMin) * unit;
    const top = Math.max(natural, prevBottom);
    const height = Math.max(b.minutes * unit, neededBlockHeight(b.rows, b.hasLongLabel, b.extraPx));
    prevBottom = top + height;
    return { top, height };
  });
  return { places, bottom: prevBottom };
}

/** 새 반의 기본 시작 시각: 그 요일에서 다른 반과 겹치지 않는 첫 시각(없으면 후보 첫 값) */
export function firstFreeStart(
  classes: ClassRow[],
  weekday: number,
  minutes: number,
  today: string,
  candidates: string[],
  fallback: string,
): string {
  for (const t of candidates) {
    const { conflicts } = checkClassTime({ id: '__new__', weekday, startTime: t, lessonMinutes: minutes } as Parameters<typeof checkClassTime>[0], classes, today);
    if (conflicts.length === 0) return t;
  }
  return candidates[0] ?? fallback;
}
