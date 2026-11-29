// 주차 색: 안내 달력(features/export/Poster.tsx)과 앱 수업 달력(MonthCalendar)이 같이 쓴다.
// 확정 시안 docs/design/notice_mockups_v5.html 의 --w1~--w4, --mk 값. 하린이 시간표는 쓰지 않는다.
import type { WeekNo } from '../engine/types.ts';

export const WEEK_COLORS: Record<WeekNo, string> = {
  1: '#FFE48A',
  2: '#C3E6C9',
  3: '#BBDDF3',
  4: '#DCD0F4',
};

/** 보강(토요 보강데이) 띠. 글자는 흰색 */
export const MAKEUP_COLOR = '#D6433A';
