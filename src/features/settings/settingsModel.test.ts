// 설정 메뉴 개편(PROMPTS_25): 줄 → 주소, 줄 요약 계산, 공휴일 지난/남은 나누기, 예전 주소 넘기기, 뒤로가기 기억
import { describe, expect, it } from 'vitest';
import { redirectFor } from '../../app/router.ts';
import { builtInHolidays } from '../../data/holidays/index.ts';
import { hhmm12 } from '../../engine/timeFmt.ts';
import type { ClosureRow, CustomHolidayRow, TrackAnchorRow } from '../../storage/types.ts';
import { backFrom, nextOrigin, nextParent } from './origin.ts';
import {
  GROUP_SCREEN_PATHS,
  SETTINGS_GROUPS,
  allSettingsRows,
  anchorRowText,
  anchorsSummary,
  closuresSummary,
  defaultHolidayYear,
  holidaysOfYear,
  holidaysSummary,
  hoursSummary,
  noticeSummary,
  pastClosures,
  pastHolidaysRange,
  splitHolidays,
  upcomingClosures,
  weekdaysLabel,
} from './settingsModel.ts';

const TODAY = '2026-12-07';

describe('줄 → 주소 (한 줄 = 한 화면)', () => {
  const rows = allSettingsRows();
  it('두 줄이 같은 주소를 열지 않는다', () => {
    const paths = rows.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });
  it('줄 이름이 겹치지 않는다', () => {
    const titles = rows.map((r) => r.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
  it('줄 주소가 줄 목록 화면 주소와 같지 않다', () => {
    for (const r of rows) expect(GROUP_SCREEN_PATHS).not.toContain(r.path);
  });
  it('묶음은 5개, 하린 시간표 줄은 없다', () => {
    expect(SETTINGS_GROUPS.map((g) => g.title)).toEqual(['체험/보강', '브리핑', '시간표', '앱개선', '공부방·계정']);
    expect(rows.map((r) => r.title)).not.toContain('하린 시간표');
  });
  it('줄 이름은 PROMPTS_25 S1과 같다', () => {
    expect(SETTINGS_GROUPS.map((g) => g.rows.map((r) => r.title))).toEqual([
      ['공휴일', '휴원·행사', '보강데이 시간', '진도 시작점', '안내 달력 문구'],
      ['문구 관리', '교육과정', '부르는 이름'],
      ['운영 요일·시간', '반 편성 시뮬레이터', '엑셀로 가져오기'],
      ['내 이름'],
      ['공부방 정보', '계정', '백업·복원'],
    ]);
  });
  it('줄 목록 화면은 ⚙가 있는 세 묶음', () => {
    expect(GROUP_SCREEN_PATHS).toEqual(['/settings', '/plan/settings', '/settings/briefing', '/settings/roster']);
  });
});

describe('공휴일', () => {
  const add = (date: string, name: string): CustomHolidayRow => ({ date, name, type: 'add' });
  const ignore = (date: string): CustomHolidayRow => ({ date, name: '', type: 'ignore' });
  it('해마다 내장 공휴일에 임시공휴일을 합쳐 날짜순', () => {
    const list = holidaysOfYear(builtInHolidays, [add('2026-12-31', '임시공휴일')], '2026');
    expect(list.every((h) => h.date.startsWith('2026'))).toBe(true);
    expect(list.map((h) => h.date)).toEqual([...list.map((h) => h.date)].sort());
    expect(list.find((h) => h.date === '2026-12-31')).toMatchObject({ name: '임시공휴일', added: true });
  });
  it('이미 있는 날짜에 임시공휴일을 또 넣어도 한 번만', () => {
    const base = holidaysOfYear(builtInHolidays, [], '2026');
    const dup = holidaysOfYear(builtInHolidays, [add(base[0].date, '또')], '2026');
    expect(dup.length).toBe(base.length);
  });
  it('오늘 포함 이후는 남은 것, 그 전은 지난 것', () => {
    const list = holidaysOfYear(builtInHolidays, [], '2026');
    const { upcoming, past } = splitHolidays(list, TODAY);
    expect(upcoming.length + past.length).toBe(list.length);
    expect(past.every((h) => h.date < TODAY)).toBe(true);
    expect(upcoming.every((h) => h.date >= TODAY)).toBe(true);
    expect(upcoming.map((h) => h.date)).toContain('2026-12-25');
    expect(splitHolidays(list, '2026-12-25').upcoming[0].date).toBe('2026-12-25');
  });
  it('다음 해는 전부 남은 공휴일', () => {
    const { upcoming, past } = splitHolidays(holidaysOfYear(builtInHolidays, [], '2027'), TODAY);
    expect(past).toEqual([]);
    expect(upcoming.length).toBeGreaterThan(10);
  });
  it('지난 공휴일 요약은 첫~마지막 이름', () => {
    const { past } = splitHolidays(holidaysOfYear(builtInHolidays, [], '2026'), TODAY);
    expect(pastHolidaysRange(past, TODAY)).toMatch(/^1\/1 .+ ~ \d+\/\d+ .+$/);
    expect(pastHolidaysRange([], TODAY)).toBe('');
    expect(pastHolidaysRange(past.slice(0, 1), TODAY)).toBe(`1/1 ${past[0].name}`);
  });
  it('설정 홈 요약: 올해 일수 · 수업하는 날 수(그 해 것만)', () => {
    const n = holidaysOfYear(builtInHolidays, [], '2026').length;
    expect(holidaysSummary(builtInHolidays, [], '2026')).toBe(`2026년 ${n}일 · 수업하는 날 0일`);
    const worked = [ignore('2026-12-25'), ignore('2027-01-01')];
    expect(holidaysSummary(builtInHolidays, worked, '2026')).toBe(`2026년 ${n}일 · 수업하는 날 1일`);
    expect(holidaysSummary(builtInHolidays, [add('2026-12-31', '임시')], '2026')).toBe(`2026년 ${n + 1}일 · 수업하는 날 0일`);
  });
  it('올해가 없으면 첫 해', () => {
    expect(defaultHolidayYear(['2026', '2027'], TODAY)).toBe('2026');
    expect(defaultHolidayYear(['2026', '2027'], '2027-03-01')).toBe('2027');
    expect(defaultHolidayYear(['2026', '2027'], '2030-01-01')).toBe('2026');
  });
});

describe('휴원·행사', () => {
  const c = (id: string, kind: ClosureRow['kind'], start: string, end: string, label: string): ClosureRow => ({ id, kind, startDate: start, endDate: end, weekdays: null, label, showOnCalendar: true });
  const list = [
    c('a', 'event', '2026-11-14', '2026-11-14', '보드게임 페스티벌'),
    c('b', 'closed', '2027-01-04', '2027-01-08', '겨울방학'),
    c('c', 'event', '2026-12-12', '2026-12-12', '학부모 설명회'),
  ];
  it('다가오는 것은 날짜순, 지난 것은 최근이 위', () => {
    expect(upcomingClosures(list, TODAY).map((x) => x.id)).toEqual(['c', 'b']);
    expect(pastClosures(list, TODAY).map((x) => x.id)).toEqual(['a']);
  });
  it('오늘 끝나는 것은 아직 다가오는 것', () => {
    expect(upcomingClosures([c('z', 'closed', '2026-12-05', '2026-12-07', '연수')], TODAY)).toHaveLength(1);
  });
  it('요약은 다가오는 최대 2개, 없으면 "없음"', () => {
    // 날짜는 앱 규칙: 올해와 연도가 다르면 "27.1/4"
    expect(closuresSummary(list, TODAY)).toBe('다음: 12/12 학부모 설명회 · 27.1/4 겨울방학');
    expect(closuresSummary([...list, c('d', 'closed', '2027-02-01', '2027-02-02', '연수')], TODAY)).toBe('다음: 12/12 학부모 설명회 · 27.1/4 겨울방학');
    expect(closuresSummary([list[1]], TODAY)).toBe('다음: 27.1/4 겨울방학');
    expect(closuresSummary([c('e', 'closed', '2026-12-28', '2026-12-30', '연말')], TODAY)).toBe('다음: 12/28 연말');
    expect(closuresSummary([list[0]], TODAY)).toBe('없음');
    expect(closuresSummary([], TODAY)).toBe('없음');
  });
  it('이미 시작한 휴원은 오늘부터로 보인다', () => {
    expect(closuresSummary([c('z', 'closed', '2026-12-05', '2026-12-09', '연수')], TODAY)).toBe('다음: 12/7 연수');
  });
});

describe('진도 시작점', () => {
  const a = (weekday: TrackAnchorRow['weekday'], startDate: string, courseMonth = '2026-11', weekNo: TrackAnchorRow['weekNo'] = 1): TrackAnchorRow => ({ weekday, startDate, courseMonth, weekNo });
  const same = [a(1, '2026-11-02'), a(2, '2026-11-03'), a(3, '2026-11-04'), a(4, '2026-11-05'), a(5, '2026-11-06')];
  it('모두 같으면 "월~금 · 11월 1주부터"', () => {
    expect(anchorsSummary(same)).toBe('월~금 · 11월 1주부터');
  });
  it('하나라도 다르면 "요일마다 달라요"', () => {
    expect(anchorsSummary([...same.slice(0, 4), a(5, '2026-11-13', '2026-11', 2)])).toBe('월~금 · 요일마다 달라요');
    expect(anchorsSummary([...same.slice(0, 4), a(5, '2026-12-04', '2026-12')])).toBe('월~금 · 요일마다 달라요');
  });
  it('없으면 안내', () => {
    expect(anchorsSummary([])).toBe('아직 없어요');
  });
  it('요일 이름: 이어지면 범위, 아니면 나열', () => {
    expect(weekdaysLabel([1, 2, 3, 4, 5])).toBe('월~금');
    expect(weekdaysLabel([1, 3, 5])).toBe('월·수·금');
    expect(weekdaysLabel([1, 2])).toBe('월·화');
    expect(weekdaysLabel([2])).toBe('화');
  });
  it('줄 글자는 "월 · 11/2부터 · 11월 1주"', () => {
    expect(anchorRowText(a(1, '2026-11-02'), TODAY)).toBe('월 · 11/2부터 · 11월 1주');
    expect(anchorRowText(a(5, '2026-12-04', '2026-12', 4), TODAY)).toBe('금 · 12/4부터 · 12월 4주');
  });
});

describe('그 밖의 요약', () => {
  it('안내 달력 문구 줄 수', () => {
    expect(noticeSummary({ makeup: ['a', 'b', 'c'], payment: ['d', 'e'] })).toBe('보강 3줄 · 결제 2줄');
  });
  it('운영 요일·시간: 같으면 한 줄, 다르면 "요일마다 달라요"', () => {
    const h = (s: string, e: string) => ({ start: s, end: e });
    const all = { 1: h('14:00', '19:00'), 2: h('14:00', '19:00'), 3: h('14:00', '19:00'), 4: h('14:00', '19:00'), 5: h('14:00', '19:00') };
    expect(hoursSummary([1, 2, 3, 4, 5], all, hhmm12)).toBe('월~금 · 2:00 ~ 7:00');
    expect(hoursSummary([1, 2, 3, 4, 5], { ...all, 3: h('15:00', '19:00') }, hhmm12)).toBe('월~금 · 요일마다 달라요');
    // 끈 요일의 시간이 달라도 켜 둔 요일만 본다
    expect(hoursSummary([1, 2], { ...all, 5: h('10:00', '12:00') }, hhmm12)).toBe('월·화 · 2:00 ~ 7:00');
  });
});

describe('예전 주소 넘기기', () => {
  it('#/settings/dev → 내 이름, #/settings/academy → 공부방 정보', () => {
    expect(redirectFor(['settings', 'dev'])).toBe('/settings/me');
    expect(redirectFor(['settings', 'academy'])).toBe('/settings/academy-info');
  });
  it('새 주소와 줄 목록 화면은 그대로', () => {
    for (const p of [['settings'], ['settings', 'briefing'], ['settings', 'roster'], ['plan', 'settings'], ['settings', 'holidays'], ['settings', 'me'], ['settings', 'academy-info']]) expect(redirectFor(p)).toBeNull();
  });
  it('이미 있던 넘기기는 그대로', () => {
    expect(redirectFor(['home'])).toBe('/plan');
    expect(redirectFor(['roster', 'vacancy'])).toBe('/roster');
  });
});

describe('‹ 뒤로 = 들어온 곳', () => {
  it('줄 목록 화면에 들어가면 그곳을 기억한다', () => {
    expect(nextOrigin(null, '/settings')).toBe('/settings');
    expect(nextOrigin(null, '/plan/settings')).toBe('/plan/settings');
    expect(nextOrigin('/settings', '/settings/briefing')).toBe('/settings/briefing');
  });
  it('안쪽 화면으로 가도 기억은 그대로', () => {
    expect(nextOrigin('/plan/settings', '/settings/holidays')).toBe('/plan/settings');
    expect(nextOrigin('/settings/briefing', '/briefing/texts/P/personal')).toBe('/settings/briefing');
    expect(nextOrigin('/settings', '/roster/sim/abc')).toBe('/settings');
  });
  it('탭 첫 화면으로 나가면 잊는다', () => {
    expect(nextOrigin('/settings', '/briefing')).toBeNull();
    expect(nextOrigin('/plan/settings', '/plan')).toBeNull();
  });
  it('들어온 곳이 없으면 기본 주소', () => {
    expect(backFrom('/settings', '/briefing')).toBe('/settings');
    expect(backFrom(null, '/briefing')).toBe('/briefing');
  });
  it('⚙ 묶음 화면: 설정 홈에서 왔으면 설정 홈, 탭에서 왔으면 탭', () => {
    expect(nextParent(null, '/settings', '/plan/settings')).toBe('/settings');
    expect(nextParent('/settings', '/plan', '/plan/settings')).toBeNull();
    // 안쪽 화면에 갔다가 돌아와도 처음 들어온 곳 그대로
    expect(nextParent('/settings', '/settings/holidays', '/plan/settings')).toBe('/settings');
    expect(nextParent(null, '/settings/holidays', '/plan/settings')).toBeNull();
  });
});
