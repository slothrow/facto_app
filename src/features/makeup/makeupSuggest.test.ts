import { describe, expect, it } from 'vitest';
import { createSeedAppData } from '../../data/seedAppData.ts';
import { DEFAULT_CURRICULUM } from '../../engine/curriculum.ts';
import { emptyRoster, type ClassRow, type RosterData } from '../../storage/rosterTypes.ts';
import { blankStudent } from '../roster/students/studentModel.ts';
import { dayHeadcount, suggestMakeup } from './makeupSuggest.ts';

const data = createSeedAppData();
// 시드 일정: 12/1(화)·12/2(수)·12/3(목)은 모두 12월 2주, 12/4(금)은 12월 1주, 12/8(화)은 12월 3주
const TODAY = '2026-11-30';
const ABSENT_DATE = '2026-12-01';

const cls = (id: string, weekday: 1 | 2 | 3 | 4 | 5, startTime = '15:30'): ClassRow => ({
  id,
  weekday,
  startTime,
  gradeCode: 6,
  gradeBasisYear: 2026,
  alias: null,
  openedOn: null,
  closedOn: null,
  memo: null,
});
const stu = (id: string) => ({ ...blankStudent(id, '2026-09-01'), id });
const anchor = (classId: string) => ({ id: `p-${classId}`, classId, courseMonth: '2026-12', stage: 'P' as const, unit: 8, memo: null });
const enroll = (classId: string, studentId: string) => ({ id: `e-${classId}-${studentId}`, studentId, classId, startDate: '2026-09-01', endDate: null });

function base(): RosterData {
  const classes = [cls('tue', 2), cls('wed', 3), cls('thu', 4), cls('fri', 5)];
  const students = ['kid', 'w1', 'w2', 't1', 't2', 't3', 't4', 't5', 'f1'].map(stu);
  return {
    ...emptyRoster(),
    classes,
    students,
    enrollments: [
      enroll('tue', 'kid'),
      enroll('wed', 'w1'),
      enroll('wed', 'w2'),
      ...['t1', 't2', 't3', 't4', 't5'].map((id) => enroll('thu', id)),
      enroll('fri', 'f1'),
    ],
    progressAnchors: classes.map((c) => anchor(c.id)),
  };
}
const absence = { date: ABSENT_DATE, classId: 'tue', studentId: 'kid' };

describe('결석 보강 추천', () => {
  it('같은 수업 코드(P8-2)를 수업하는 다른 반 날짜만, 인원 5명 미만만 추천한다', () => {
    const s = suggestMakeup(data, base(), DEFAULT_CURRICULUM, absence, TODAY);
    expect(s.code).toBe('P8-2');
    // 수요일 반(2명)은 추천, 목요일 반(5명)은 꽉 차서 제외. 금요일 반은 12/4(12월 1주)는 코드가 달라서 제외,
    // 일주일 뒤 12/11(12월 2주)에 같은 코드를 수업하니 그날은 추천
    expect(s.weekday.map((w) => [w.date, w.classId, w.count])).toEqual([
      ['2026-12-02', 'wed', 2],
      ['2026-12-11', 'fri', 1],
    ]);
  });

  it('인원은 결석한 아이를 빼고 보강·체험 아이를 더해 센다', () => {
    const r = base();
    r.absences = [{ date: '2026-12-03', classId: 'thu', studentId: 't1' }];
    expect(dayHeadcount(r, 'thu', '2026-12-03')).toBe(4);
    const s = suggestMakeup(data, r, DEFAULT_CURRICULUM, absence, TODAY);
    expect(s.weekday.map((w) => [w.classId, w.count])).toEqual([
      ['wed', 2],
      ['thu', 4],
      ['fri', 1],
    ]);
    r.classGuests = [{ date: '2026-12-03', classId: 'thu', studentId: 'f1' }];
    expect(dayHeadcount(r, 'thu', '2026-12-03')).toBe(5);
    expect(suggestMakeup(data, r, DEFAULT_CURRICULUM, absence, TODAY).weekday.map((w) => w.classId)).toEqual(['wed', 'fri']);
  });

  it('결석일 이전이나 오늘부터 3주(21일) 밖은 추천하지 않는다', () => {
    // 오늘이 한참 뒤(12/30)면 12/2·12/3은 이미 지나서 없다. 코드가 같은 날도 21일 밖이면 제외
    const s = suggestMakeup(data, base(), DEFAULT_CURRICULUM, absence, '2026-12-30');
    expect(s.weekday).toEqual([]);
  });

  it('이미 그 반 명단에 있거나 이미 보강으로 잡은 반은 다시 추천하지 않는다', () => {
    const r = base();
    r.classGuests = [{ date: '2026-12-02', classId: 'wed', studentId: 'kid' }];
    // 수요일 12/2는 빠지고 금요일 12/11만 남는다
    expect(suggestMakeup(data, r, DEFAULT_CURRICULUM, absence, TODAY).weekday.map((w) => w.classId)).toEqual(['fri']);
  });

  it('진도(수업 코드)가 없으면 같은 코드 반을 찾지 못한다고 알린다', () => {
    const r = { ...base(), progressAnchors: [] };
    const s = suggestMakeup(data, r, DEFAULT_CURRICULUM, absence, TODAY);
    expect(s.code).toBeNull();
    expect(s.codeNote).toMatch(/진도/);
    expect(s.weekday).toEqual([]);
  });

  it('이번 달 토요 보강데이 시간 칸과 예약 인원을 준다(시드 12/19)', () => {
    const r = base();
    r.makeupBookings = [
      { id: 'm1', studentId: 'w1', date: '2026-12-19', startTime: '10:00', memo: null },
      { id: 'm2', studentId: 'w2', date: '2026-12-19', startTime: '10:00', memo: null },
    ];
    const s = suggestMakeup(data, r, DEFAULT_CURRICULUM, absence, TODAY);
    expect(s.saturday.map((d) => d.date)).toEqual(['2026-12-19']);
    const ten = s.saturday[0].slots.find((x) => x.time === '10:00');
    expect(ten?.count).toBe(2);
    expect(s.saturday[0].slots).toHaveLength(10);
  });

  it('이번 수업월에 이미 보강한 기록이 있으면 안내만 한다(추천은 그대로)', () => {
    const r = base();
    r.classGuests = [{ date: '2026-12-09', classId: 'wed', studentId: 'kid' }]; // 12월 3주 = 12월 진도
    const s = suggestMakeup(data, r, DEFAULT_CURRICULUM, absence, TODAY);
    expect(s.monthlyLimit).toMatch(/월 1회/);
    expect(s.weekday.length).toBeGreaterThan(0);
    expect(suggestMakeup(data, base(), DEFAULT_CURRICULUM, absence, TODAY).monthlyLimit).toBeNull();
  });
});
