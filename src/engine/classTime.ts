// 반 시간 규칙. SPEC_students 1장, 3.2. 순수 함수.
// 교실이 하나라 같은 요일에 시간이 겹치는 반은 있을 수 없다.

/** 기본 수업 길이(분). 반마다 다르면 classMinutes로 읽는다 */
export const CLASS_MINUTES = 50;
export const MIN_LESSON_MINUTES = 30;
export const MAX_LESSON_MINUTES = 120;
/** 앞 반 종료와 다음 반 시작 사이 최소 간격(미만이면 경고) */
export const MIN_GAP_MINUTES = 10;

export const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** '16:30' → '오후 4:30' */
export function formatTimeKo(hhmm: string): string {
  const m = toMinutes(hhmm);
  const h = Math.floor(m / 60);
  const ampm = h < 12 ? '오전' : '오후';
  return `${ampm} ${shortTime(hhmm)}`;
}

/** '16:30' → '4:30' (오전/오후 없이) */
export function shortTime(hhmm: string): string {
  const m = toMinutes(hhmm);
  const h = Math.floor(m / 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m % 60).padStart(2, '0')}`;
}

/** 시작 시간 선택지(10분 단위) */
export function startTimeOptions(from = '09:00', to = '21:00'): string[] {
  const out: string[] = [];
  for (let m = toMinutes(from); m <= toMinutes(to); m += 10) out.push(fromMinutes(m));
  return out;
}

/** 반의 수업 길이 설정(SPEC_students 3.4). 모두 비면 50분 */
export interface LessonLength {
  lessonMinutes?: number;
  /** 기간 한정 시작·끝 수업월('YYYY-MM'). 둘 다 비면 기간 없이 항상 lessonMinutes */
  minutesFrom?: string | null;
  minutesTo?: string | null;
}

export interface TimedClass extends LessonLength {
  id: string;
  weekday: number;
  startTime: string;
  openedOn: string | null;
  closedOn: string | null;
}

/** 수업 길이로 쓸 수 있는 값인지(30~120분, 10분 단위) */
export const isValidLessonMinutes = (m: number) => Number.isInteger(m) && m >= MIN_LESSON_MINUTES && m <= MAX_LESSON_MINUTES && m % 10 === 0;

/** 길이를 따로 정했는지(50분이 아니거나 기간 한정이 있음) */
export const hasCustomLength = (c: LessonLength) => (c.lessonMinutes ?? CLASS_MINUTES) !== CLASS_MINUTES;

/** 기간 한정이 있는지 */
export const hasLengthPeriod = (c: LessonLength) => Boolean(c.minutesFrom && c.minutesTo);

/**
 * 그 수업월(courseMonth, 'YYYY-MM')의 수업 길이(분).
 * 기간 한정이 없으면 항상 lessonMinutes. 있으면 minutesFrom~minutesTo 안에서만 lessonMinutes, 밖은 50분으로 돌아온다.
 */
export function classMinutes(c: LessonLength, courseMonth: string): number {
  const base = c.lessonMinutes ?? CLASS_MINUTES;
  if (!hasLengthPeriod(c)) return base;
  return courseMonth >= c.minutesFrom! && courseMonth <= c.minutesTo! ? base : CLASS_MINUTES;
}

/**
 * 시간 겹침·간격을 볼 때 쓰는 "가장 긴 길이". 기간 한정 반도 기간 안에는 긴 길이이므로,
 * 저장 전 검사는 기간과 상관없이 이 값으로 해서 어느 달에도 겹치지 않게 한다.
 */
export const maxClassMinutes = (c: LessonLength) => Math.max(c.lessonMinutes ?? CLASS_MINUTES, CLASS_MINUTES);

/** 수업월을 알아내는 함수: (요일, 날짜) → 'YYYY-MM'. 일정 엔진이 있는 곳에서 만들어 넘기고, 없으면 달력월로 본다 */
export type CourseMonthOf = (weekday: number, date: string) => string;
export const calendarMonthOf: CourseMonthOf = (_weekday, date) => date.slice(0, 7);

/** 그 날짜 수업의 길이. 수업월은 courseMonthOf로 알아낸다 */
export const classMinutesOn = (c: LessonLength & { weekday: number }, date: string, courseMonthOf: CourseMonthOf = calendarMonthOf) =>
  classMinutes(c, courseMonthOf(c.weekday, date));

/** 시작 시각 + 길이 → 끝 시각 'HH:MM' */
export const endTimeOf = (startTime: string, minutes: number) => fromMinutes(toMinutes(startTime) + minutes);

/** 그 날짜에 운영 중인 반인지(개설일 이후, 폐반일 전) */
export function isClassOpenOn(cls: Pick<TimedClass, 'openedOn' | 'closedOn'>, date: string): boolean {
  if (cls.openedOn && date < cls.openedOn) return false;
  if (cls.closedOn && date >= cls.closedOn) return false;
  return true;
}

/** 폐반하지 않은 반(앞으로 운영할 반). 개설일이 미래여도 포함 */
export const isClassActive = (cls: Pick<TimedClass, 'closedOn'>, today: string) => !cls.closedOn || cls.closedOn > today;

/** 두 반 사이 간격(분). 음수면 겹침. 길이를 안 주면 50분으로 본다(앞선 쪽 길이가 간격을 정한다) */
export function gapMinutes(a: string, b: string, aMinutes = CLASS_MINUTES, bMinutes = CLASS_MINUTES): number {
  const aFirst = toMinutes(a) <= toMinutes(b);
  const [first, second, firstMinutes] = aFirst ? [a, b, aMinutes] : [b, a, bMinutes];
  return toMinutes(second) - (toMinutes(first) + firstMinutes);
}

export interface TimeCheck {
  /** 겹치는 반 → 저장 불가 */
  conflicts: TimedClass[];
  /** 간격 10분 미만 → 경고(저장 가능) */
  tight: TimedClass[];
}

/**
 * 새로 만들거나 고칠 반(candidate)을 같은 요일의 다른 운영 중인 반과 비교한다.
 * 폐반한 반, 자기 자신은 빼고 본다.
 */
export function checkClassTime<T extends TimedClass>(candidate: TimedClass, classes: T[], today: string): { conflicts: T[]; tight: T[] } {
  const conflicts: T[] = [];
  const tight: T[] = [];
  for (const c of classes) {
    if (c.id === candidate.id || c.weekday !== candidate.weekday || !isClassActive(c, today)) continue;
    const gap = gapMinutes(c.startTime, candidate.startTime, maxClassMinutes(c), maxClassMinutes(candidate));
    if (gap < 0) conflicts.push(c);
    else if (gap < MIN_GAP_MINUTES) tight.push(c);
  }
  return { conflicts, tight };
}
