import { describe, expect, it } from 'vitest';
import { hiddenHomeworks, posterPpm, POSTER_FONT } from './HarinPoster.tsx';
import type { GridBlock } from './HarinGrid.tsx';
import { planBlockText } from '../../engine/harin/index.ts';

const look = { emoji: '', name: '도서관', color: '#fff', place: null, shortName: '도서관' };
const g = (id: string, weekday: number, s: string, e: string, n: number): GridBlock => ({
  id, weekday, startTime: s, endTime: e, look, palette: { bg: '#fff', ink: '#000' }, icon: '', items: Array.from({ length: n }, (_, k) => ({ id: `${id}-${k}`, name: `숙제${k}`, minutes: 20 })),
});

describe('이미지 저장: 한 장(1080×1920)에 맞춤', () => {
  const blocks = [g('a', 1, '09:30', '11:30', 4), g('b', 2, '19:30', '20:20', 3)];
  it('8:00~22:30 범위: 1분당 높이가 줄어도 1920 안에 들어간다', () => {
    const ppm = posterPpm({ start: 8 * 60, end: 22 * 60 + 30 }, blocks);
    // 고정 영역(제목·머리글·주말·범례·여백) + 격자 ≤ 1920
    expect(ppm).toBeGreaterThanOrEqual(0.9);
    expect(ppm * 870 + 100 + 140 + 116 + 330 + 100).toBeLessThanOrEqual(1920 + 1);
  });
  it('13:00~23:00 범위도 한 장: 1분당 높이가 2.0을 넘지 않는다', () => {
    const ppm = posterPpm({ start: 13 * 60, end: 23 * 60 }, blocks);
    expect(ppm).toBeLessThanOrEqual(2.0);
    expect(ppm * 600 + 786).toBeLessThanOrEqual(1920 + 1);
  });
  it('글자 크기는 줄이지 않는다(블록 이름 26 이상, 숙제 22 이상)', () => {
    expect(POSTER_FONT.name).toBeGreaterThanOrEqual(26);
    expect(POSTER_FONT.item).toBeGreaterThanOrEqual(22);
    expect(POSTER_FONT.min).toBeGreaterThanOrEqual(22);
  });
  it('높이가 모자라 못 보인 숙제는 아래 "숨은 숙제"로 모은다', () => {
    const ppm = 1.0; // 120분 = 118px
    const plan = planBlockText({ heightPx: 118, font: POSTER_FONT, itemCount: 4 });
    const hidden = hiddenHomeworks(blocks, ppm);
    expect((hidden[1] ?? []).length).toBe(4 - plan.fit);
    expect(hidden[2]?.length ?? 0).toBeGreaterThan(0);
  });
});
