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
  it('60분 블록(폰 58px) 숙제 2개 → 시간 줄 없음 + 숙제 2개 + "+N개 더" 없음', () => {
    expect(planBlockText({ heightPx: 58, font: phone, itemCount: 2 })).toEqual({ mode: 'full', showTime: false, fit: 2, more: 0 });
  });
  it('60분 블록 숙제 4개 → 시간 줄 없음 + 들어가는 만큼 + "+N개 더"', () => {
    const p = planBlockText({ heightPx: 58, font: phone, itemCount: 4 });
    expect(p.showTime).toBe(false);
    expect(p.fit).toBeGreaterThan(0);
    expect(p.fit + p.more).toBe(4);
    expect(p.more).toBeGreaterThan(0);
  });
  it('숙제 0개 → 시간 줄 있음', () => {
    expect(planBlockText({ heightPx: 58, font: phone, itemCount: 0 })).toEqual({ mode: 'full', showTime: true, fit: 0, more: 0 });
  });
  it('숙제가 시간 줄까지 다 들어가면 시간 줄도 보인다(높이가 충분할 때)', () => {
    expect(planBlockText({ heightPx: 70, font: phone, itemCount: 2 })).toEqual({ mode: 'full', showTime: true, fit: 2, more: 0 });
  });
  it('폰·태블릿·PC 모두 같은 규칙: 숙제가 다 안 들어가면 시간 줄을 뺀다', () => {
    const tablet = { name: 13.5, time: 11.3, item: 11.7, min: 10.4 };
    for (const [font, h] of [[phone, 58], [tablet, 60 * 1.06 - 2], [pc, 60 * 1.12 - 2]] as const) {
      const p = planBlockText({ heightPx: h, font, itemCount: 3 });
      if (p.fit + p.more === 3 && p.more === 0 && p.showTime) continue; // 다 들어가면 시간도 보임
      expect(p.showTime).toBe(false);
    }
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
