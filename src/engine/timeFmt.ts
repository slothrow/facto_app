// 시간·날짜 표기를 앱 전체에서 같게(PROMPTS_20 B2): 시간은 12시간제 숫자만("3:30"), 날짜는 "11/28"(연도가 다르면 "25.11/28").
import { shortTime } from './classTime.ts';
import { weekdayOf } from './dates.ts';

const DAY = ['일', '월', '화', '수', '목', '금', '토'];

/** 'HH:MM' → "3:30" */
export const hhmm12 = (hhmm: string): string => shortTime(hhmm);

/** ISO 시각 → 이 기기 시간의 "2:52"(오전·오후 글자 없이) */
export function clock12(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours() % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD' → "11/28". 올해(today)와 연도가 다르면 "25.11/28" */
export function shortDateKo(date: string, today: string): string {
  const md = `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
  return date.slice(0, 4) === today.slice(0, 4) ? md : `${date.slice(2, 4)}.${md}`;
}

/** "1/1 (목)" — 공휴일 목록 등 */
export const shortDateDay = (date: string, today: string): string => `${shortDateKo(date, today)} (${DAY[weekdayOf(date)]})`;
