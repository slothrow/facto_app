// 앱 초기 데이터(SPEC 6장). 설정 탭 "초기 데이터 불러오기"가 이 상태로 되돌린다.
import { monthOf } from '../engine/dates.ts';
import { DEFAULT_NOTICE, serializeNotice } from '../engine/notice.ts';
import type { AppData, AppSettings } from '../storage/types.ts';
import { seedConfirmedSessions, seedTracks } from './seed.ts';

/** 예전 이름(글 하나). 새 형식의 글로 맞춰 둔다 */
export const DEFAULT_NOTICE_TEMPLATE = serializeNotice(DEFAULT_NOTICE);

export const DEFAULT_SETTINGS: AppSettings = {
  academyName: '플레이팩토 망포꿈수학',
  slogan: '수학에 생각과 재미를 더하는 플레이팩토 망포꿈수학',
  noticeTemplate: DEFAULT_NOTICE_TEMPLATE,
  notice: { makeup: [...DEFAULT_NOTICE.makeup], payment: [...DEFAULT_NOTICE.payment] },
  operatingWeekdays: [1, 2, 3, 4, 5],
  offsetWarningThreshold: 2,
};

const SEED_CONFIRMED_AT = '2026-11-01T00:00:00+09:00';

export function createSeedAppData(): AppData {
  const months = ['2026-11', '2026-12'];
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS, operatingWeekdays: [...DEFAULT_SETTINGS.operatingWeekdays] },
    trackAnchors: seedTracks.map((t) => ({
      weekday: t.weekday,
      startDate: t.anchor.date,
      courseMonth: t.anchor.courseMonth,
      weekNo: t.anchor.weekNo,
    })),
    customHolidays: [],
    closures: [
      {
        id: 'seed-event-boardgame',
        kind: 'event',
        startDate: '2026-11-14',
        endDate: '2026-11-14',
        weekdays: null,
        label: '2026 수원 플레이팩토 보드게임 페스티벌',
        showOnCalendar: true,
      },
    ],
    sessionOverrides: [],
    makeupOverrides: [{ date: '2026-12-19', type: 'add' }],
    monthPlans: months.map((ym) => ({
      calendarMonth: ym,
      status: 'confirmed',
      confirmedAt: SEED_CONFIRMED_AT,
      snapshot: seedConfirmedSessions.filter((s) => monthOf(s.date) === ym),
    })),
    exportHistory: [],
  };
}
