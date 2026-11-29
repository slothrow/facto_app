import { describe, expect, it } from 'vitest';
import {
  CLASS_MINUTES,
  checkClassTime,
  classMinutes,
  classMinutesOn,
  endTimeOf,
  gapMinutes,
  hasCustomLength,
  isValidLessonMinutes,
  maxClassMinutes,
  type CourseMonthOf,
  type TimedClass,
} from './classTime.ts';

const today = '2026-12-01';
const cls = (id: string, startTime: string, over: Partial<TimedClass> = {}): TimedClass => ({
  id,
  weekday: 2,
  startTime,
  openedOn: null,
  closedOn: null,
  ...over,
});

describe('반 수업 길이', () => {
  it('길이를 안 정하면 50분', () => {
    expect(classMinutes({}, '2026-12')).toBe(50);
    expect(hasCustomLength({})).toBe(false);
  });

  it('기간 없이 90분이면 어느 달이든 90분', () => {
    const c = { lessonMinutes: 90 };
    expect(classMinutes(c, '2026-12')).toBe(90);
    expect(classMinutes(c, '2030-01')).toBe(90);
    expect(hasCustomLength(c)).toBe(true);
  });

  it('기간 한정: 시작·끝 수업월 안에서만 90분, 밖은 50분으로 복귀', () => {
    const c = { lessonMinutes: 90, minutesFrom: '2026-12', minutesTo: '2027-02' };
    expect(classMinutes(c, '2026-11')).toBe(50);
    expect(classMinutes(c, '2026-12')).toBe(90);
    expect(classMinutes(c, '2027-01')).toBe(90);
    expect(classMinutes(c, '2027-02')).toBe(90);
    expect(classMinutes(c, '2027-03')).toBe(50);
  });

  it('날짜로 읽을 때 수업월은 resolver가 알려 준다(달력월과 다를 수 있다)', () => {
    const c = { weekday: 2, lessonMinutes: 90, minutesFrom: '2026-12', minutesTo: '2026-12' };
    // 1월 5일 수업이 12월 진도(4주째)에 속하는 경우
    const resolver: CourseMonthOf = (_w, date) => (date === '2027-01-05' ? '2026-12' : date.slice(0, 7));
    expect(classMinutesOn(c, '2027-01-05', resolver)).toBe(90);
    expect(classMinutesOn(c, '2027-01-12', resolver)).toBe(50);
    // resolver를 안 주면 달력월로 본다
    expect(classMinutesOn(c, '2027-01-05')).toBe(50);
  });

  it('길이 값 검사: 30~120분, 10분 단위', () => {
    expect([30, 50, 90, 120].every(isValidLessonMinutes)).toBe(true);
    expect([20, 125, 55, 130, 0].some(isValidLessonMinutes)).toBe(false);
  });

  it('90분 반 뒤에는 10분 간격이 있어야 한다', () => {
    const ninety = cls('a', '15:30', { lessonMinutes: 90 }); // 15:30~17:00
    expect(gapMinutes('15:30', '17:10', 90, 50)).toBe(10);
    expect(checkClassTime(cls('b', '17:10'), [ninety], today)).toEqual({ conflicts: [], tight: [] });
    // 17:00 시작은 간격 0 → 경고
    expect(checkClassTime(cls('b', '17:00'), [ninety], today).tight).toHaveLength(1);
    // 16:30(50분 반 기본 간격이면 괜찮았을 시각)은 90분 반과 겹친다
    expect(checkClassTime(cls('b', '16:30'), [ninety], today).conflicts).toHaveLength(1);
  });

  it('새로 만드는 반이 길면 뒤의 반과 겹침을 본다', () => {
    const next = cls('n', '16:30');
    expect(checkClassTime(cls('c', '15:30', { lessonMinutes: 90 }), [next], today).conflicts).toHaveLength(1);
    expect(checkClassTime(cls('c', '15:30'), [next], today).conflicts).toHaveLength(0);
  });

  it('기간 한정 반도 겹침 검사는 긴 길이로 한다(어느 달에도 겹치지 않게)', () => {
    const limited = cls('a', '15:30', { lessonMinutes: 90, minutesFrom: '2026-12', minutesTo: '2027-02' });
    expect(maxClassMinutes(limited)).toBe(90);
    expect(checkClassTime(cls('b', '16:30'), [limited], today).conflicts).toHaveLength(1);
  });

  it('끝 시각', () => {
    expect(endTimeOf('15:30', 90)).toBe('17:00');
    expect(endTimeOf('16:30', CLASS_MINUTES)).toBe('17:20');
  });
});
