import { describe, expect, it } from 'vitest';
import { elasticLayout, growLayout, type LayoutBlock } from './posterLayout.ts';

const range = { start: 14 * 60, end: 23 * 60 }; // 9시간 = 54칸
const blk = (id: string, s: string, e: string, need: number): LayoutBlock => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return { id, start: m(s), end: m(e), need };
};
const heightOf = (l: ReturnType<typeof elasticLayout>, b: LayoutBlock) => l.yOf(b.end) - l.yOf(b.start);

describe('이미지용 글자 우선 배치', () => {
  it('글자가 다 들어가면 시간 비율 그대로(전체 높이 = gridH)', () => {
    const b = blk('a', '16:00', '17:30', 100); // 90분 = 9칸, gridH 1080이면 20px×9 = 180px ≥ 100
    const l = elasticLayout({ ...range, blocks: [b], gridH: 1080 });
    expect(l.ok).toBe(true);
    expect(l.total).toBeCloseTo(1080, 0);
    expect(heightOf(l, b)).toBeCloseTo(180, 0);
    expect(l.yOf(range.start)).toBe(0);
  });

  it('짧은 블록이 글자 높이보다 작으면 그 칸을 늘리고 나머지를 줄여서 gridH에 맞춘다', () => {
    const small = blk('s', '15:00', '15:30', 120); // 30분 = 3칸, 비율대로면 60px인데 글자는 120px 필요
    const big = blk('b', '17:00', '19:00', 100);
    const l = elasticLayout({ ...range, blocks: [small, big], gridH: 1080 });
    expect(l.ok).toBe(true);
    expect(heightOf(l, small)).toBeGreaterThanOrEqual(119.5); // 글자 우선
    expect(heightOf(l, big)).toBeGreaterThanOrEqual(99.5);
    expect(l.total).toBeLessThanOrEqual(1080.5);
    // 늘어난 만큼 다른 구간이 줄었다(비율 20px/칸보다 작은 칸이 생김)
    expect(Math.min(...l.slotHeights)).toBeLessThan(20);
  });

  it('요일이 달라도 같은 시간대는 같은 높이를 쓴다(눈금 공유): 한 요일의 긴 글자가 다른 요일 칸도 늘린다', () => {
    const mon = blk('mon', '16:00', '16:20', 90); // 20분인데 글자는 90px
    const tue = blk('tue', '16:00', '16:20', 20);
    const l = elasticLayout({ ...range, blocks: [mon, tue], gridH: 1080 });
    expect(heightOf(l, mon)).toBeGreaterThanOrEqual(89.5);
    expect(heightOf(l, tue)).toBeCloseTo(heightOf(l, mon), 3);
  });

  it('블록끼리 시간이 겹치지 않으면 늘려도 서로 겹치지 않는다(이어 붙은 블록)', () => {
    const a = blk('a', '15:00', '15:30', 90);
    const b = blk('b', '15:30', '16:00', 90);
    const l = elasticLayout({ ...range, blocks: [a, b], gridH: 1080 });
    expect(l.yOf(a.end)).toBeCloseTo(l.yOf(b.start), 6);
    expect(heightOf(l, a)).toBeGreaterThanOrEqual(89.5);
    expect(heightOf(l, b)).toBeGreaterThanOrEqual(89.5);
  });

  it('글자가 필요한 높이만으로 gridH를 넘으면 ok=false(상세 목록이 필요)', () => {
    const blocks = [blk('a', '14:00', '14:30', 400), blk('b', '15:00', '15:30', 400), blk('c', '16:00', '16:30', 400)];
    const l = elasticLayout({ ...range, blocks, gridH: 900 });
    expect(l.ok).toBe(false);
  });

  it('블록이 없으면 시간 비율 그대로', () => {
    const l = elasticLayout({ ...range, blocks: [], gridH: 540 });
    expect(l.ok).toBe(true);
    expect(l.yOf(14 * 60 + 60)).toBeCloseTo(60, 6);
    expect(l.yOf(23 * 60)).toBeCloseTo(540, 6);
  });
});

describe('growLayout (줄어들지 않는 늘임표)', () => {
  it('글자가 충분하면 시간 비율 그대로', () => {
    const l = growLayout({ start: 840, end: 900, unit: 1.2, blocks: [{ id: 'a', start: 840, end: 900, need: 10 }] });
    expect(l.total).toBeCloseTo(72, 5);
    expect(l.yOf(870)).toBeCloseTo(36, 5);
  });
  it('글자가 모자라면 그 블록 구간만 늘어나서 전체가 커진다', () => {
    const l = growLayout({ start: 840, end: 960, unit: 1, blocks: [{ id: 'a', start: 840, end: 870, need: 90 }] });
    expect(l.yOf(870) - l.yOf(840)).toBeGreaterThanOrEqual(89.9);
    expect(l.total).toBeCloseTo(90 + 90, 0);
  });
  it('minuteAt은 yOf의 역함수(10분 단위)', () => {
    const l = growLayout({ start: 840, end: 960, unit: 1, blocks: [{ id: 'a', start: 840, end: 870, need: 90 }] });
    for (const m of [840, 850, 870, 900, 960]) expect(l.minuteAt(l.yOf(m))).toBe(m);
  });
});
