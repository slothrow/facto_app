import { describe, expect, it } from 'vitest';
import { canPlaceKid } from './harin.ts';
import { hourLabel, hourMarks, planBlockText, timeLabel, yOfMinute } from './blockLayout.ts';

const phone = { name: 11.5, time: 9.5, item: 10, min: 8 };
const pc = { name: 15, time: 12.5, item: 13, min: 11.5 };

describe('블록 안 줄 계산', () => {
  it('짧은 블록: 20·30분은 한 줄(이름 + 시작 시각), 10분은 색만 — 폰', () => {
    expect(planBlockText({ heightPx: 28, font: phone, itemCount: 3 })).toEqual({ mode: 'one', showTime: false, fit: 0, more: 0 }); // 30분(1px/분 - 2)
    expect(planBlockText({ heightPx: 18, font: phone, itemCount: 0 }).mode).toBe('one'); // 20분
    expect(planBlockText({ heightPx: 8, font: phone, itemCount: 0 }).mode).toBe('none'); // 10분
  });
  it('짧은 블록 — PC(1.12px/분)', () => {
    expect(planBlockText({ heightPx: 30 * 1.12 - 2, font: pc, itemCount: 0 }).mode).toBe('one');
    expect(planBlockText({ heightPx: 20 * 1.12 - 2, font: pc, itemCount: 0 }).mode).toBe('one');
    expect(planBlockText({ heightPx: 10 * 1.12 - 2, font: pc, itemCount: 0 }).mode).toBe('none');
  });
  it('40분 이상은 이름·시간(full)', () => {
    expect(planBlockText({ heightPx: 40, font: phone, itemCount: 0 }).mode).toBe('full');
  });
  it('높이가 충분하면 숙제를 모두 보인다', () => {
    expect(planBlockText({ heightPx: 120, font: phone, itemCount: 3 })).toMatchObject({ showTime: true, fit: 3, more: 0 });
  });
  it('모자라면 "+N개 더"를 위해 한 줄을 남기고 나머지를 센다', () => {
    const p = planBlockText({ heightPx: 60, font: phone, itemCount: 4 });
    expect(p.showTime).toBe(true);
    expect(p.fit + p.more).toBe(4);
    expect(p.more).toBeGreaterThan(0);
  });
  it('PC 글자에서도 합이 맞는다', () => {
    for (const h of [50, 70, 90, 140]) {
      const p = planBlockText({ heightPx: h, font: pc, itemCount: 5 });
      expect(p.fit + p.more === 5 || (p.fit === 0 && p.more === 0)).toBe(true);
    }
  });
  it('시간 줄: 폭이 모자라면 시작 시각만', () => {
    expect(timeLabel('14:00', '15:00', 9.5, 80)).toBe('2:00~3:00');
    expect(timeLabel('22:00', '22:30', 9.5, 40)).toBe('10:00~');
  });
});

describe('시간 축은 선형', () => {
  it('어느 시간대든 1시간 높이가 같다', () => {
    const start = 13 * 60;
    for (const ppm of [1.0, 1.12]) {
      const hours = [13, 14, 17, 20, 22].map((h) => yOfMinute((h + 1) * 60, start, ppm) - yOfMinute(h * 60, start, ppm));
      expect(new Set(hours.map((x) => Math.round(x * 100))).size).toBe(1);
      expect(hours[0]).toBeCloseTo(60 * ppm);
    }
  });
  it('정시 눈금', () => {
    expect(hourMarks(13 * 60, 23 * 60)).toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22].map((h) => h * 60));
    expect(hourMarks(8 * 60 + 30, 22 * 60 + 30)[0]).toBe(9 * 60);
    expect(hourLabel(14 * 60)).toBe('2시');
    expect(hourLabel(9 * 60)).toBe('9시');
  });
});

describe('입력 범위는 시간표 범위 기준', () => {
  const b = { id: 'x', startTime: '08:30', endTime: '09:10' };
  it('범위를 주면 그 안은 놓을 수 있고 밖은 안 된다', () => {
    expect(canPlaceKid([], b, 1, '08:30', '09:10', { start: 480, end: 1350 }).ok).toBe(true);
    expect(canPlaceKid([], b, 1, '07:30', '08:10', { start: 480, end: 1350 }).ok).toBe(false);
    expect(canPlaceKid([], b, 1, '23:00', '24:00', { start: 480, end: 1440 }).ok).toBe(true);
  });
  it('범위를 안 주면 예전처럼 12:00~23:00', () => {
    expect(canPlaceKid([], b, 1, '08:30', '09:10').ok).toBe(false);
  });
});
