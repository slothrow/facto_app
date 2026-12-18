// 체험/보강 달력 계산(순수 함수). 화면은 이 결과를 그리기만 한다.
// - 월~토 6칸. 일요일은 칸이 없다. 앞·뒤 달 날짜도 채운다(흐린 칸)
// - 공휴일·대체공휴일(빨강), "이 날 정규수업 하기"를 켠 공휴일(빨강 날짜 + "수업")
// - 체험: 적은 글 그대로(예전 행은 시간·이름·학년·메모를 이어 붙여 한 칸 글로)
// - 토요 보강데이: 첫 예약 시작 ~ 마지막 예약 끝, 인원
import { scheduleFor } from '../../app/scheduleInput.ts';
import { builtInHolidays } from '../../data/holidays/index.ts';
import { shortTime } from '../../engine/classTime.ts';
import { addDays, monthEnd, monthOf, monthStart, weekdayOf } from '../../engine/dates.ts';
import { formatLabel } from '../../engine/label.ts';
import type { DayCell, DayStatus, WeekNo } from '../../engine/types.ts';
import { newId, type RosterData, type TrialLessonRow } from '../../storage/rosterTypes.ts';
import type { AppData } from '../../storage/types.ts';
import { makeupSummary, type MakeupSummary } from '../makeup/makeupModel.ts';
import { trialPerson } from '../roster/waitlist/waitlistModel.ts';

// ---------------- 체험 글 ----------------

/** 새 글 형식인지: 이름·시간 없이 memo에만 적은 행 */
export const isFreeTrial = (t: Pick<TrialLessonRow, 'name' | 'startTime' | 'waitlistId'>) => !t.name && !t.startTime && !t.waitlistId;

/** 체험 칸에 보일 글. 새 글은 적은 그대로, 예전 행은 "시간 이름 학년 메모"를 이어 붙인다 */
export function trialText(roster: Pick<RosterData, 'waitlist'>, t: TrialLessonRow): string {
  if (isFreeTrial(t)) return t.memo ?? '';
  const p = trialPerson(roster, t, t.date);
  return [t.startTime ? shortTime(t.startTime) : '', p.name, p.grade ?? '', t.memo ?? ''].filter(Boolean).join(' ');
}

/**
 * 체험이 여러 개라 칩이 한 줄일 때 쓰는 짧은 글: 앞의 시간 표기를 더 짧게("6시반" → "6:30", "6시 40분" → "6:40").
 * 정시("7시")는 이미 가장 짧아서 그대로. 시간이 없으면 글 그대로.
 */
export function compactTrialTime(text: string): string {
  const t = text.trim();
  const half = t.match(/^(\d{1,2})\s*시\s*반(?=\s|$|[^가-힣])/);
  if (half) return `${half[1]}:30${t.slice(half[0].length)}`;
  const min = t.match(/^(\d{1,2})\s*시\s*(\d{1,2})\s*분/);
  if (min) return `${min[1]}:${min[2].padStart(2, '0')}${t.slice(min[0].length)}`;
  return t;
}

/** 글 앞의 시간 표기("7시", "6시반", "6:40", "6시 40분")를 뺀 나머지. 같은 아이를 두 번 적었는지 비교할 때 쓴다 */
export function trialRest(text: string): string {
  const t = text.trim();
  const rest = t
    .replace(/^\d{1,2}\s*시\s*반/, '')
    .replace(/^\d{1,2}\s*시\s*\d{1,2}\s*분/, '')
    .replace(/^\d{1,2}\s*:\s*\d{2}/, '')
    .replace(/^\d{1,2}\s*시/, '');
  return rest.replace(/\s+/g, ' ').trim();
}

/** 그날 체험 전부(반에 붙은 것 + 안 붙은 것). 시간 글자 순 → 만든 순(저장된 순서). 빈 글은 맨 뒤 */
export function trialsOfDay(roster: Pick<RosterData, 'trialLessons' | 'waitlist'>, date: string): TrialLessonRow[] {
  const rows = roster.trialLessons.filter((t) => t.date === date);
  // 정렬 열쇠 = 글 앞의 시간("6:30", "7시")만. 시간이 없으면 빈 글자(맨 뒤)
  const key = (t: TrialLessonRow) => {
    const m = compactTrialTime(trialText(roster, t)).match(/^(\d{1,2})(?::(\d{2})|시)/);
    return m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : '';
  };
  return rows
    .map((t, i) => ({ t, i, k: key(t) }))
    .sort((a, b) => (a.k === '' ? 1 : 0) - (b.k === '' ? 1 : 0) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0) || a.i - b.i)
    .map((x) => x.t);
}

/** 새로 적은 글과 "시간 뺀 나머지"가 같은 기존 체험(그날). 없으면 null */
export function similarTrial(roster: Pick<RosterData, 'trialLessons' | 'waitlist'>, date: string, text: string, exceptId?: string): TrialLessonRow | null {
  const rest = trialRest(text);
  if (!rest) return null;
  return roster.trialLessons.find((t) => t.date === date && t.id !== exceptId && trialRest(trialText(roster, t)) === rest) ?? null;
}

/** 새 체험 칸(빈 글). 글은 전부 memo에, name은 '' (DB 구조는 그대로) */
export const newTrial = (date: string, classId: string | null = null): TrialLessonRow => ({
  id: newId(),
  date,
  classId,
  waitlistId: null,
  name: '',
  memo: '',
  startTime: null,
  gradeCode: null,
  gradeBasisYear: null,
});

/** 글을 고쳐 저장할 행. 예전 행도 한 칸 글로 합쳐 memo에 담고 name·시간·학년·대기자 연결을 비운다 */
export const withTrialText = (t: TrialLessonRow, text: string): TrialLessonRow => ({ ...t, name: '', startTime: null, waitlistId: null, gradeCode: null, gradeBasisYear: null, memo: text });

// ---------------- 달력 칸 ----------------

export interface HolidayInfo {
  name: string;
  /** "이 날 정규수업 하기"를 켠 공휴일 */
  teaches: boolean;
}

/** 공휴일 이름(수업을 하기로 한 날도 이름은 남긴다) */
export function holidayInfo(data: Pick<AppData, 'customHolidays'>, date: string): HolidayInfo | null {
  const custom = data.customHolidays.find((h) => h.date === date && h.type === 'add');
  const built = builtInHolidays.find((h) => h.date === date);
  const name = custom?.name ?? built?.name;
  if (!name) return null;
  return { name, teaches: data.customHolidays.some((h) => h.date === date && h.type === 'ignore') };
}

export interface PlanCell {
  date: string;
  /** 이 달 칸은 "9", 앞·뒤 달 칸은 "11/30" */
  label: string;
  /** 1=월 … 6=토 */
  weekday: number;
  adjacent: boolean;
  isToday: boolean;
  status: DayStatus;
  /** 회차 색(1~4주). 수업이 없는 날은 null */
  weekNo: WeekNo | null;
  holiday: HolidayInfo | null;
  /** 휴원 날: 첫 날은 이름, 다음 날부터 "휴원". 휴원이 아니면 null */
  closure: string | null;
  skipped: boolean;
  events: string[];
  /** 체험 글(체험이 있는 날. 앞·뒤 달 칸은 비움) */
  trials: string[];
  /** 토요 보강데이면 요약(예약이 없으면 people 0) */
  makeup: MakeupSummary | null;
  /** 칸 높이에서 계산한 줄 수 배정(글자가 반쯤 잘려 보이지 않게 줄 단위로만 자른다) */
  layout: CellLayout;
}

// ---------------- 칸 안 줄 수 계산(PROMPTS_20 A1) ----------------
// 칸 안 글자는 10.5px / 줄 높이 13px. 칩 = 줄 수 × 13 + 위아래 여백 4, 칩 사이 2.
// 체험 1개 = 최대 3줄, 2개 이상 = 칩마다 1줄 + 넘치면 "+N", 토요 보강이 있으면 보강 먼저 + 남은 높이에 체험.

/** 칸 높이(px). 폰 112, PC 96 */
export const CELL_HEIGHT = { phone: 112, pc: 96 } as const;
export const LINE = 13;
const PAD = 4;
const GAP = 2;
const CHIP_CHROME = PAD + GAP;
/** 칸 안쪽 높이: 위 테두리 1 + 위아래 안쪽 여백 4+4 */
const innerHeight = (h: number) => h - 9;

export interface CellLayout {
  /** 보이는 체험 칩마다 줄 수(trials 앞에서부터) */
  trialLines: number[];
  /** 안 보이는 체험 수("+N" 칩으로 표시). 0이면 없음 */
  more: number;
  /** "+N" 칩을 칸 안에 그릴 자리가 있다 */
  showMore: boolean;
  /** 행사 글자 줄 수(칸마다 같게) */
  eventLines: number;
  /** 공휴일 이름 줄 수 */
  holidayLines: number;
  /** 칸 안에 놓은 것들의 높이 합(px). 안쪽 높이 이하여야 한다 */
  used: number;
  inner: number;
}

type LayoutSource = Pick<PlanCell, 'adjacent' | 'weekNo' | 'holiday' | 'closure' | 'skipped' | 'events' | 'trials' | 'makeup'>;

export function cellLayout(cell: LayoutSource, cellHeight: number = CELL_HEIGHT.phone): CellLayout {
  const inner = innerHeight(cellHeight);
  let used = 20; // 날짜 줄
  const holidayLines = cell.holiday ? (cell.holiday.name.length > 5 ? 2 : 1) : 0;
  if (cell.holiday) used += holidayLines * LINE + (cell.holiday.teaches && !cell.adjacent ? LINE : 0);
  if (cell.weekNo && (!cell.holiday || cell.holiday.teaches)) used += 13; // 회차 색 줄(5) + 위아래 4
  if (cell.closure) used += LINE + CHIP_CHROME;
  if (cell.skipped) used += LINE + GAP;
  const eventLines = cell.events.length === 0 ? 0 : cell.events.length === 1 && cell.trials.length <= 1 && !cell.makeup ? 2 : 1;
  used += cell.events.length * (eventLines * LINE + GAP);
  if (cell.makeup) used += LINE + GAP + (cell.makeup.range ? LINE * 2 + 8 : 0); // "보강데이" 한 줄 + 시작/끝 2줄 칸
  const left = inner - used;
  const n = cell.trials.length;
  let trialLines: number[] = [];
  let more = 0;
  let showMore = false;
  if (n === 1) {
    const lines = Math.min(3, Math.floor((left - CHIP_CHROME) / LINE));
    if (lines >= 1) {
      trialLines = [lines];
      used += lines * LINE + CHIP_CHROME;
    } else more = 1;
  } else if (n >= 2) {
    const chip = LINE + CHIP_CHROME;
    const fit = Math.max(0, Math.floor(left / chip));
    if (n <= fit) trialLines = Array(n).fill(1);
    else {
      const visible = Math.max(0, fit - 1);
      trialLines = Array(visible).fill(1);
      more = n - visible;
      showMore = fit >= 1;
      if (showMore) used += chip; // "+N" 칩
    }
    used += trialLines.length * chip;
  }
  return { trialLines, more, showMore, eventLines, holidayLines, used, inner };
}

export interface PlanGrid {
  weeks: PlanCell[][];
  /** 화면에 그린 첫·끝 날짜(앞뒤 달 포함) */
  from: string;
  to: string;
}

/** 그 달 칸에 들어갈 월~토 날짜들(앞·뒤 달 포함, 일요일 제외) */
export function gridDates(ym: string): string[][] {
  const first = monthStart(ym);
  const last = monthEnd(ym);
  // 첫 날이 속한 주의 월요일(일요일이면 다음 날부터)
  const wd = weekdayOf(first);
  let cur = wd === 0 ? addDays(first, 1) : addDays(first, -(wd - 1));
  const weeks: string[][] = [];
  while (cur <= last) {
    weeks.push([0, 1, 2, 3, 4, 5].map((i) => addDays(cur, i)));
    cur = addDays(cur, 7);
  }
  return weeks;
}

export function buildPlanGrid(data: AppData, roster: Pick<RosterData, 'trialLessons' | 'waitlist' | 'makeupBookings'>, ym: string, today: string, cellHeight: number = CELL_HEIGHT.phone): PlanGrid {
  const weeks = gridDates(ym);
  const from = weeks[0][0];
  const to = weeks[weeks.length - 1][5];
  const out = scheduleFor(data, { from, to });
  const byDate = new Map<string, DayCell>(out.days.map((d) => [d.date, d]));
  const trialsBy = new Map<string, TrialLessonRow[]>();
  for (const t of roster.trialLessons) trialsBy.set(t.date, [...(trialsBy.get(t.date) ?? []), t]);
  const mkBy = new Map<string, { startTime: string; studentId: string }[]>();
  for (const b of roster.makeupBookings) mkBy.set(b.date, [...(mkBy.get(b.date) ?? []), b]);

  const cellOf = (date: string, prev: string | null): PlanCell => {
    const c = byDate.get(date)!;
    const adjacent = monthOf(date) !== ym;
    const hol = holidayInfo(data, date);
    const sessionWeek = c.session?.weekNo ?? null;
    const prevClosure = prev ? byDate.get(prev)?.closureLabel : undefined;
    const closure = c.closureLabel && c.status !== 'holiday' ? (prevClosure === c.closureLabel ? '휴원' : c.closureLabel) : null;
    const base = {
      date,
      label: adjacent ? `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}` : String(Number(date.slice(8, 10))),
      weekday: weekdayOf(date),
      adjacent,
      isToday: date === today,
      status: c.status,
      weekNo: c.status === 'session' ? sessionWeek : null,
      holiday: hol,
      closure,
      skipped: c.status === 'skipped',
      events: adjacent ? [] : c.events,
      trials: adjacent ? [] : (trialsBy.get(date) ?? []).map((t) => trialText(roster, t)).filter((x) => x.trim()),
      makeup: adjacent || c.status !== 'makeup' ? null : makeupSummary(mkBy.get(date) ?? []),
    };
    return { ...base, layout: cellLayout(base, cellHeight) };
  };

  return {
    from,
    to,
    weeks: weeks.map((w) => w.map((d, i) => cellOf(d, i === 0 ? addDays(d, -2) : w[i - 1]))),
  };
}

/** 날짜 시트 머리 칩: "12월 2주"(수업이 있는 날) */
export const sessionChipText = (cell: DayCell | undefined) => (cell?.status === 'session' && cell.session ? formatLabel(cell.session) : null);

// ---------------- 휴강 그림 ----------------

export interface ImpactDay {
  date: string;
  /** 회차 이름("2주", "1월 1주")과 색. 수업이 없으면 null */
  label: string | null;
  weekNo: WeekNo | null;
  /** 이 날에 수업이 없어졌다(휴강) */
  off: boolean;
}

export interface ImpactDiagram {
  /** 영향 받는 요일(0=일 … 6=토)과 이름 */
  weekday: number;
  before: ImpactDay[];
  after: ImpactDay[];
  /** 바뀌는 칸(날짜) */
  changed: Set<string>;
  /** 그 외 같이 바뀌는 요일 수 */
  otherWeekdays: number;
  /** 한 줄 설명(예: "1월 1주는 1/6로 밀림") */
  note: string;
}

/**
 * 바꾸기 전·후 일정을 비교해 "그 요일 4주"를 두 줄 그림 데이터로 만든다.
 * 영향 받는 요일 중 가장 많이 바뀌는 요일 1개를 고르고, 나머지는 "그 외 n개 요일도" 한 줄로 센다.
 */
export function impactDiagram(before: AppData, after: AppData, fromDate: string, horizonDays = 182, count = 4): ImpactDiagram | null {
  const range = { from: fromDate, to: addDays(fromDate, horizonDays) };
  const a = scheduleFor(before, range);
  const b = scheduleFor(after, range);
  const changedBy = new Map<number, string[]>();
  a.days.forEach((da, i) => {
    const db = b.days[i];
    const la = da.status === 'session' ? `${da.session!.courseMonth}#${da.session!.weekNo}` : da.status;
    const lb = db.status === 'session' ? `${db.session!.courseMonth}#${db.session!.weekNo}` : db.status;
    if (la !== lb && da.weekday >= 1 && da.weekday <= 5) changedBy.set(da.weekday, [...(changedBy.get(da.weekday) ?? []), da.date]);
  });
  if (changedBy.size === 0) return null;
  // 가장 많이 바뀌는 요일. 같으면 바꾸는 날의 요일을 먼저
  const dayWd = weekdayOf(fromDate);
  const [weekday] = [...changedBy.entries()].sort((x, y) => y[1].length - x[1].length || (x[0] === dayWd ? -1 : 0) - (y[0] === dayWd ? -1 : 0))[0];
  const dates = a.days.filter((d) => d.weekday === weekday && d.date >= fromDate).slice(0, count).map((d) => d.date);
  const pick = (out: typeof a, d: string): ImpactDay => {
    const c = out.days.find((x) => x.date === d)!;
    const ses = c.status === 'session' ? c.session! : null;
    return { date: d, label: ses ? (ses.courseMonth === monthOf(d) ? `${ses.weekNo}주` : formatLabel(ses)) : null, weekNo: ses?.weekNo ?? null, off: !ses };
  };
  const bef = dates.map((d) => pick(a, d));
  const aft = dates.map((d) => pick(b, d));
  const changed = new Set(dates.filter((_, i) => bef[i].label !== aft[i].label || bef[i].off !== aft[i].off));
  return { weekday, before: bef, after: aft, changed, otherWeekdays: changedBy.size - 1, note: impactNote(a, b, weekday, fromDate) };
}

/** "1월 1주는 1/6로 밀림"처럼 이 요일에서 가장 먼저 밀리거나 당겨진 회차 한 줄 */
function impactNote(a: ReturnType<typeof scheduleFor>, b: ReturnType<typeof scheduleFor>, weekday: number, fromDate: string): string {
  const where = (out: typeof a) => {
    const map = new Map<string, string>();
    for (const d of out.days) if (d.weekday === weekday && d.status === 'session' && d.session) map.set(`${d.session.courseMonth}#${d.session.weekNo}`, d.date);
    return map;
  };
  const wa = where(a);
  const wb = where(b);
  for (const [key, dateA] of [...wa].filter(([, dt]) => dt >= fromDate).sort((x, y) => x[1].localeCompare(y[1]))) {
    const dateB = wb.get(key);
    if (dateB && dateB !== dateA) {
      const [cm, wk] = key.split('#');
      const md = `${Number(dateB.slice(5, 7))}/${Number(dateB.slice(8, 10))}`;
      return `${Number(cm.slice(5))}월 ${wk}주는 ${md}로 ${dateB > dateA ? '밀림' : '당겨짐'}`;
    }
  }
  return '다른 수업 날짜에는 영향이 없어요';
}
