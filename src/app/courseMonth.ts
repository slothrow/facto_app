// 날짜 → 수업월 찾기와 반별 수업 길이(SPEC_students 14.1). 일정 엔진에서 수업월을 읽는다.
import { useMemo } from 'react';
import { useAppData } from './AppDataContext.tsx';
import { scheduleFor } from './scheduleInput.ts';
import { addDays, weekdayOf } from '../engine/dates.ts';
import { calendarMonthOf, classMinutes, type CourseMonthOf, type LessonLength } from '../engine/classTime.ts';
import type { AppData } from '../storage/types.ts';

/** 기준 날짜가 든 주(월~일)에서 그 요일(1=월 … 5=금)의 날짜 */
export function dateInWeek(ref: string, weekday: number): string {
  const w = weekdayOf(ref) === 0 ? 7 : weekdayOf(ref);
  return addDays(ref, weekday - w);
}

/** from~to 사이 일정에서 수업월을 읽는 함수. 일정에 없는 날짜는 달력월로 본다 */
export function buildCourseMonthOf(data: AppData, from: string, to: string): CourseMonthOf {
  try {
    const out = scheduleFor(data, { from, to });
    const map = new Map<string, string>();
    for (const d of out.days) if (d.session) map.set(d.date, d.session.courseMonth);
    return (weekday, date) => map.get(date) ?? calendarMonthOf(weekday, date);
  } catch {
    return calendarMonthOf;
  }
}

/** 기준 날짜가 든 주의 실제 수업 길이를 돌려주는 함수(시간표·빈자리 화면용) */
export function useClassLengthOn(refDate: string) {
  const { data } = useAppData();
  return useMemo(() => {
    const monthOf = buildCourseMonthOf(data, addDays(refDate, -7), addDays(refDate, 14));
    return (cls: LessonLength & { weekday?: number }) => {
      const wd = cls.weekday ?? 1;
      return classMinutes(cls, monthOf(wd, dateInWeek(refDate, wd)));
    };
  }, [data, refDate]);
}
