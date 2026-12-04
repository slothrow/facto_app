import { describe, expect, it } from 'vitest';
import { clock12, hhmm12, shortDateDay, shortDateKo } from './timeFmt.ts';

describe('시간·날짜 표기', () => {
  it('24시간 → 12시간 숫자만', () => {
    expect(hhmm12('16:30')).toBe('4:30');
    expect(hhmm12('09:00')).toBe('9:00');
    expect(hhmm12('12:10')).toBe('12:10');
    expect(hhmm12('13:30')).toBe('1:30');
  });
  it('보낸 시각 14:52 → 2:52', () => {
    expect(clock12(new Date(2026, 11, 9, 14, 52).toISOString())).toBe('2:52');
    expect(clock12(new Date(2026, 11, 9, 0, 5).toISOString())).toBe('12:05');
    expect(clock12(new Date(2026, 11, 9, 12, 0).toISOString())).toBe('12:00');
  });
  it('날짜: 올해는 11/28, 연도가 다르면 25.11/28', () => {
    expect(shortDateKo('2026-11-28', '2026-12-04')).toBe('11/28');
    expect(shortDateKo('2025-11-28', '2026-12-04')).toBe('25.11/28');
    expect(shortDateDay('2026-01-01', '2026-12-04')).toBe('1/1 (목)');
  });
});
