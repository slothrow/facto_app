import { describe, expect, it } from 'vitest';
import type { SimClassRow } from '../../storage/rosterTypes.ts';
import { computeVacancies } from '../vacancy.ts';
import { canPlace } from './canPlace.ts';
import { withHoursDefaults } from './model.ts';

const sc = (id: string, weekday: 1 | 2 | 3 | 4 | 5, startTime: string, over: Partial<SimClassRow> = {}): SimClassRow => ({
  id,
  draftId: 'd',
  sourceClassId: null,
  weekday,
  startTime,
  gradeCode: 7,
  gradeBasisYear: 2026,
  alias: null,
  memo: null,
  removed: false,
  mergedInto: null,
  startStage: null,
  startUnit: null,
  ...over,
});
const hours = withHoursDefaults();

describe('시안: 반마다 다른 수업 길이', () => {
  it('90분 반(15:30~17:00) 뒤 17:10은 놓을 수 있고, 17:00은 간격 경고, 16:30은 겹쳐서 불가', () => {
    const d = { classes: [sc('a', 2, '15:30', { lessonMinutes: 90 })] };
    expect(canPlace(d, null, 2, '17:10', hours)).toEqual({ kind: 'ok' });
    expect(canPlace(d, null, 2, '17:00', hours)).toMatchObject({ kind: 'warn' });
    expect(canPlace(d, null, 2, '16:30', hours)).toMatchObject({ kind: 'block' });
  });

  it('새 반이 90분이면 뒤의 반과 겹침을 따진다', () => {
    const d = { classes: [sc('b', 3, '16:30')] };
    expect(canPlace(d, null, 3, '15:30', hours, 90)).toMatchObject({ kind: 'block' });
    expect(canPlace(d, null, 3, '15:30', hours, 50)).toEqual({ kind: 'ok' }); // 15:30~16:20 → 16:30까지 간격 10분
  });

  it('90분 반은 운영 시간(18:30) 끝을 넘으면 경고', () => {
    const d = { classes: [] as SimClassRow[] };
    expect(canPlace(d, null, 1, '17:30', hours, 50)).toEqual({ kind: 'ok' }); // 17:30~18:20
    expect(canPlace(d, null, 1, '17:30', hours, 90)).toMatchObject({ kind: 'warn', reasons: ['운영 시간대 밖'] });
  });

  it('기간 한정 90분 반도 놓을 때는 긴 길이로 겹침을 본다', () => {
    const d = { classes: [sc('a', 4, '15:30', { lessonMinutes: 90, minutesFrom: '2026-12', minutesTo: '2027-02' })] };
    expect(canPlace(d, null, 4, '16:30', hours)).toMatchObject({ kind: 'block' });
  });
});

describe('빈자리: 90분 반이 있으면 그 시간은 새 반 시각에서 빠진다', () => {
  it('90분 반 15:30~17:00 → 새 반은 16:30에 못 열고 17:10 이후에 열 수 있다', () => {
    const draft = {
      draft: { id: 'd', name: 'x', baseDate: '2026-12-01', sourceDraftId: null, status: 'editing' as const, gradeView: 'current' as const, memo: null, editedAt: '', appliedAt: null, appliedSummary: null, baseSnapshot: { classes: [], members: [] } },
      classes: [sc('a', 2, '15:30', { lessonMinutes: 90 })],
      members: [],
    };
    const r = computeVacancies({ baseDate: '2026-12-01', grade: 7, source: { kind: 'draft', draft }, waitlist: [], hours });
    const tue = r.slots.filter((s) => s.weekday === 2).map((s) => s.startTime);
    expect(tue).not.toContain('16:30');
    expect(tue).not.toContain('17:00');
    expect(tue).toContain('17:10');
  });
});
