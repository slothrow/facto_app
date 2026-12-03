import { describe, expect, it } from 'vitest';
import { POSTER_FONT, POSTER_H, POSTER_MAX_H, blockNeed, oneLineNeed, planPoster, posterVisibleItems, weekendHeight, type PosterBlockSpec } from './posterFit.ts';

const b = (minutes: number, itemCount: number): PosterBlockSpec => ({ minutes, itemCount });
// 가짜 데이터: 화요일 도서관 120분에 숙제 4개 등
const fake = [b(90, 3), b(120, 4), b(120, 3), b(50, 0), b(30, 0), b(20, 0)];

describe('저장 이미지: 세로 크기 규칙', () => {
  it('13:00~23:00(600분): 1920에 맞추고 숙제는 전부 보인다(+N개 더 없음)', () => {
    const p = planPoster({ span: 600, blocks: fake, weekendRows: 3 });
    expect(p.height).toBe(POSTER_H);
    expect(p.overflow).toBe(false);
    for (const x of fake.filter((y) => y.itemCount > 0)) {
      const h = x.minutes * p.ppm - 4;
      expect(posterVisibleItems(h, x.itemCount)).toEqual({ shown: x.itemCount, more: 0 });
    }
  });
  it('8:00~22:30(870분)도 한 장(≤2400): 넘칠 때만 줄이고 그때만 못 넣은 숙제가 생긴다', () => {
    const p = planPoster({ span: 870, blocks: fake, weekendRows: 3 });
    expect(p.height).toBeGreaterThanOrEqual(POSTER_H);
    expect(p.height).toBeLessThanOrEqual(POSTER_MAX_H);
    const lost = fake.reduce((n, x) => n + (x.itemCount ? posterVisibleItems(x.minutes * p.ppm - 4, x.itemCount).more : 0), 0);
    if (!p.overflow) expect(lost).toBe(0);
  });
  it('8:00~21:30(780분)는 숙제가 다 들어간 채 늘어난다', () => {
    const p = planPoster({ span: 780, blocks: fake, weekendRows: 3 });
    expect(p.overflow).toBe(false);
    expect(p.height).toBeLessThanOrEqual(POSTER_MAX_H);
  });
  it('숙제 8개짜리 블록이 있어도 2400 이하로 저장된다', () => {
    const p = planPoster({ span: 600, blocks: [b(120, 8), ...fake], weekendRows: 3 });
    expect(p.height).toBeLessThanOrEqual(POSTER_MAX_H);
    expect(p.overflow).toBe(false);
    expect(posterVisibleItems(120 * p.ppm - 4, 8).more).toBe(0);
  });
  it('2400을 넘을 때만 줄이고, 그때만 +N개 더', () => {
    const p = planPoster({ span: 870, blocks: [b(30, 6), ...fake], weekendRows: 3, hiddenLines: () => 2 });
    expect(p.overflow).toBe(true);
    expect(p.height).toBe(POSTER_MAX_H);
    expect(posterVisibleItems(30 * p.ppm - 4, 6).more).toBeGreaterThan(0);
  });
  it('숙제 줄이 늘수록 블록이 높아지고, 한 줄 블록은 낮다', () => {
    expect(blockNeed(4)).toBeGreaterThan(blockNeed(2));
    expect(blockNeed(0)).toBeGreaterThan(oneLineNeed());
    expect(weekendHeight(3)).toBeGreaterThan(weekendHeight(1));
  });
  it('이미지 글자는 앱보다 크다(이름 26, 숙제 23, 분 20)', () => {
    expect(POSTER_FONT.name).toBeGreaterThanOrEqual(26);
    expect(POSTER_FONT.item).toBeGreaterThanOrEqual(22);
    expect(POSTER_FONT.min).toBeGreaterThanOrEqual(20);
    expect(POSTER_FONT.icon).toBe(36);
  });
});
