// 설정 메뉴(PROMPTS_25): 줄 목록(한 줄 = 한 화면)과 줄 아래 "지금 값 요약"을 계산한다. 화면·저장소와 상관없는 순수 함수.
import { WEEKDAY_NAMES } from '../../engine/label.ts';
import { shortDateKo } from '../../engine/timeFmt.ts';
import type { Holiday, Weekday } from '../../engine/types.ts';
import type { ClosureRow, CustomHolidayRow, TrackAnchorRow } from '../../storage/types.ts';

// ---------------------------------------------------------------
// 줄 목록. 설정 홈과 탭 ⚙ 묶음 화면이 같은 목록을 쓴다.
// ---------------------------------------------------------------

export type SettingsGroupId = 'plan' | 'briefing' | 'roster' | 'dev' | 'academy';

export interface SettingsRowDef {
  /** 요약을 찾는 이름 */
  id: string;
  /** 줄 이름 = 들어간 화면 제목 */
  title: string;
  /** 주소(`#` 뒤). 줄마다 서로 달라야 한다 */
  path: string;
}

export interface SettingsGroupDef {
  id: SettingsGroupId;
  /** 설정 홈의 묶음 이름 */
  title: string;
  /** 탭 ⚙에서 여는 묶음 화면의 주소. 앱개선·공부방·계정은 ⚙가 없다 */
  gearPath: string | null;
  /** 묶음 화면 제목 */
  gearTitle: string;
  /** ⚙가 달린 탭 주소(묶음 화면 ‹ 뒤로 기본 목적지) */
  tabPath: string;
  rows: SettingsRowDef[];
}

export const SETTINGS_GROUPS: SettingsGroupDef[] = [
  {
    id: 'plan',
    title: '체험/보강',
    gearPath: '/plan/settings',
    gearTitle: '체험/보강 설정',
    tabPath: '/plan',
    rows: [
      { id: 'holidays', title: '공휴일', path: '/settings/holidays' },
      { id: 'closures', title: '휴원·행사', path: '/settings/closures' },
      { id: 'makeupHours', title: '보강데이 시간', path: '/settings/makeup-hours' },
      { id: 'anchors', title: '진도 시작점', path: '/settings/anchors' },
      { id: 'notice', title: '안내 달력 문구', path: '/settings/notice' },
    ],
  },
  {
    id: 'briefing',
    title: '브리핑',
    gearPath: '/settings/briefing',
    gearTitle: '브리핑 설정',
    tabPath: '/briefing',
    rows: [
      { id: 'texts', title: '문구 관리', path: '/briefing/texts' },
      { id: 'curriculum', title: '교육과정', path: '/settings/curriculum' },
      { id: 'callNames', title: '부르는 이름', path: '/settings/call-names' },
    ],
  },
  {
    id: 'roster',
    title: '시간표',
    gearPath: '/settings/roster',
    gearTitle: '시간표 설정',
    tabPath: '/roster',
    rows: [
      { id: 'hours', title: '운영 요일·시간', path: '/settings/hours' },
      { id: 'sim', title: '반 편성 시뮬레이터', path: '/roster/sim' },
      { id: 'import', title: '엑셀로 가져오기', path: '/settings/import' },
    ],
  },
  {
    id: 'dev',
    title: '앱개선',
    gearPath: null,
    gearTitle: '앱개선 설정',
    tabPath: '/dev',
    rows: [{ id: 'me', title: '내 이름', path: '/settings/me' }],
  },
  {
    id: 'academy',
    title: '공부방·계정',
    gearPath: null,
    gearTitle: '공부방·계정',
    tabPath: '/settings',
    rows: [
      { id: 'academyInfo', title: '공부방 정보', path: '/settings/academy-info' },
      { id: 'account', title: '계정', path: '/settings/account' },
      { id: 'backup', title: '백업·복원', path: '/settings/backup' },
    ],
  },
];

/** 줄 목록 화면(들어온 곳이 이 주소이면 ‹ 뒤로가 여기로 돌아온다) */
export const GROUP_SCREEN_PATHS = ['/settings', ...SETTINGS_GROUPS.flatMap((g) => (g.gearPath ? [g.gearPath] : []))];

/** 줄 → 주소 표(모든 줄) */
export const allSettingsRows = (): SettingsRowDef[] => SETTINGS_GROUPS.flatMap((g) => g.rows);

/** 줄 이름. 그 줄이 여는 화면의 제목도 같은 글자를 쓴다 */
export const rowTitle = (id: string): string => allSettingsRows().find((r) => r.id === id)?.title ?? id;

// ---------------------------------------------------------------
// 공휴일: 남은 것 / 지난 것
// ---------------------------------------------------------------

export interface HolidayItem {
  date: string;
  name: string;
  /** 직접 추가한 임시공휴일 */
  added: boolean;
}

/** 그 해의 공휴일(내장 + 임시공휴일 추가), 날짜순 */
export function holidaysOfYear(builtIn: Holiday[], custom: CustomHolidayRow[], year: string): HolidayItem[] {
  const base = builtIn.filter((h) => h.date.startsWith(year)).map((h) => ({ date: h.date, name: h.name, added: false }));
  const baseDates = new Set(base.map((h) => h.date));
  const extra = custom
    .filter((h) => h.type === 'add' && h.date.startsWith(year) && !baseDates.has(h.date))
    .map((h) => ({ date: h.date, name: h.name || '임시공휴일', added: true }));
  return [...base, ...extra].sort((a, b) => a.date.localeCompare(b.date));
}

/** 오늘 이후(오늘 포함)는 남은 것, 그 전은 지난 것 */
export function splitHolidays(list: HolidayItem[], today: string): { upcoming: HolidayItem[]; past: HolidayItem[] } {
  return { upcoming: list.filter((h) => h.date >= today), past: list.filter((h) => h.date < today) };
}

/** 지난 공휴일 한 줄 요약: "1/1 신정 ~ 10/9 한글날". 하나뿐이면 그것만 */
export function pastHolidaysRange(past: HolidayItem[], today: string): string {
  if (past.length === 0) return '';
  const one = (h: HolidayItem) => `${shortDateKo(h.date, today)} ${h.name}`;
  return past.length === 1 ? one(past[0]) : `${one(past[0])} ~ ${one(past[past.length - 1])}`;
}

/** 설정 홈: "2026년 20일 · 수업하는 날 1일" */
export function holidaysSummary(builtIn: Holiday[], custom: CustomHolidayRow[], year: string): string {
  const list = holidaysOfYear(builtIn, custom, year);
  const dates = new Set(list.map((h) => h.date));
  const worked = new Set(custom.filter((h) => h.type === 'ignore' && dates.has(h.date)).map((h) => h.date)).size;
  return `${year}년 ${list.length}일 · 수업하는 날 ${worked}일`;
}

/** 올해가 내장 연도에 있으면 올해, 아니면 첫 연도 */
export function defaultHolidayYear(years: string[], today: string): string {
  const y = today.slice(0, 4);
  return years.includes(y) ? y : years[0];
}

// ---------------------------------------------------------------
// 휴원·행사
// ---------------------------------------------------------------

/** 오늘 이후에도 이어지는 휴원·행사만, 시작일 순 */
export function upcomingClosures(closures: ClosureRow[], today: string): ClosureRow[] {
  return closures.filter((c) => c.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
}

/** 지난 것(끝난 날이 오늘 전), 최근 것이 위 */
export function pastClosures(closures: ClosureRow[], today: string): ClosureRow[] {
  return closures.filter((c) => c.endDate < today).sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** 설정 홈: "다음: 12/12 학부모 설명회 · 1/4 휴원"(최대 2개), 없으면 "없음" */
export function closuresSummary(closures: ClosureRow[], today: string): string {
  const next = upcomingClosures(closures, today).slice(0, 2);
  if (next.length === 0) return '없음';
  return `다음: ${next.map((c) => `${shortDateKo(c.startDate < today ? today : c.startDate, today)} ${c.label}`).join(' · ')}`;
}

// ---------------------------------------------------------------
// 진도 시작점
// ---------------------------------------------------------------

/** 월~금처럼 3일 이상 이어지면 "월~금", 아니면 "월·수·금" */
export function weekdaysLabel(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 0) return '없음';
  const name = (d: number) => WEEKDAY_NAMES[d as Weekday];
  const contiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  return contiguous && sorted.length >= 3 ? `${name(sorted[0])}~${name(sorted[sorted.length - 1])}` : sorted.map(name).join('·');
}

const monthNo = (courseMonth: string) => Number(courseMonth.slice(5, 7));

/** "11월 1주" */
export const startPointLabel = (a: Pick<TrackAnchorRow, 'courseMonth' | 'weekNo'>): string => `${monthNo(a.courseMonth)}월 ${a.weekNo}주`;

/** 설정 홈: 모두 같으면 "월~금 · 11월 1주부터", 다르면 "월~금 · 요일마다 달라요" */
export function anchorsSummary(anchors: TrackAnchorRow[]): string {
  if (anchors.length === 0) return '아직 없어요';
  const days = weekdaysLabel(anchors.map((a) => a.weekday));
  const same = anchors.every((a) => a.courseMonth === anchors[0].courseMonth && a.weekNo === anchors[0].weekNo);
  return same ? `${days} · ${startPointLabel(anchors[0])}부터` : `${days} · 요일마다 달라요`;
}

/** 진도 시작점 화면의 한 줄: "월 · 11/2부터 · 11월 1주" */
export function anchorRowText(a: TrackAnchorRow, today: string): string {
  return `${WEEKDAY_NAMES[a.weekday]} · ${shortDateKo(a.startDate, today)}부터 · ${startPointLabel(a)}`;
}

// ---------------------------------------------------------------
// 그 밖의 요약
// ---------------------------------------------------------------

/** "보강 3줄 · 결제 2줄" */
export const noticeSummary = (n: { makeup: string[]; payment: string[] }): string => `보강 ${n.makeup.length}줄 · 결제 ${n.payment.length}줄`;

/** "월~금 · 2:00 ~ 7:00". 요일마다 시간이 다르면 "월~금 · 요일마다 달라요" */
export function hoursSummary(weekdays: number[], hours: Record<number, { start: string; end: string }>, fmt: (hhmm: string) => string): string {
  const days = weekdaysLabel(weekdays);
  const list = (weekdays.length ? weekdays : [1]).map((w) => hours[w]).filter(Boolean);
  const same = list.length > 0 && list.every((h) => h.start === list[0].start && h.end === list[0].end);
  return same ? `${days} · ${fmt(list[0].start)} ~ ${fmt(list[0].end)}` : `${days} · 요일마다 달라요`;
}
