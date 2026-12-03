import { describe, expect, it } from 'vitest';
import { planBlockText } from '../../engine/harin/index.ts';
import { ACADEMY_PALETTE, KIND_PALETTE, academyPalette, inkOf, paletteOf, scaleFor } from './harinTheme.ts';

const cat = (name: string, color: string, isActivity = false) => ({ name, color, isActivity, isTravel: false });

describe('하린 테마', () => {
  it('폭에 따라 크기 단계가 한 번에 정해진다', () => {
    expect(scaleFor(390).size).toBe('phone');
    expect(scaleFor(800).size).toBe('tablet');
    expect(scaleFor(1280).size).toBe('pc');
  });
  it('PC 글자는 폰보다 작지 않고 태블릿은 PC의 90%', () => {
    const p = scaleFor(390).font;
    const t = scaleFor(900).font;
    const c = scaleFor(1280).font;
    for (const k of Object.keys(p) as (keyof typeof p)[]) {
      expect(c[k]).toBeGreaterThanOrEqual(p[k]);
      expect(t[k]).toBeCloseTo(c[k] * 0.9, 0);
    }
    expect(scaleFor(390).font.name).toBeGreaterThanOrEqual(9.5);
    expect(scaleFor(390).font.time).toBeGreaterThanOrEqual(9.5);
  });
  it('기본 종류 색은 시안 값으로, 사용자가 바꾼 색은 그대로', () => {
    expect(paletteOf(cat('숙제', '#bae6fd'))).toEqual(KIND_PALETTE.study);
    expect(paletteOf(cat('숙제', '#ff0000')).bg).toBe('#ff0000');
    expect(paletteOf(cat('자체수업', '#fde68a'))).toEqual(KIND_PALETTE.home);
    expect(paletteOf(cat('새종류', '#ccddee')).ink).toMatch(/^hsl/);
  });
  it('진한 글자색을 만든다', () => {
    expect(inkOf('#ffffff')).toMatch(/^hsl\(\d+ \d+% 26%\)$/);
    expect(inkOf('nope')).toBe('#2B2622');
  });
  it('학원 색: 팔레트에 있는 색은 유지, 예전 색은 만든 순서대로 하나씩', () => {
    expect(academyPalette('#CDEDE6', 0)).toEqual(ACADEMY_PALETTE[1]);
    expect(academyPalette('#fbcfe8', 0)).toEqual(ACADEMY_PALETTE[0]);
    expect(academyPalette('#fbcfe8', 1)).toEqual(ACADEMY_PALETTE[1]);
    expect(academyPalette(undefined, 7)).toEqual(ACADEMY_PALETTE[1]);
    expect(paletteOf(cat('학원', '#fbcfe8', true), { color: '#E2DDF7' }, 0)).toEqual(ACADEMY_PALETTE[2]);
  });
});

describe('앱 세로(1분당 높이)와 짧은 블록', () => {
  it('폰 1.35 / 태블릿 1.4 / PC 1.5px', () => {
    expect(scaleFor(390).ppm).toBe(1.35);
    expect(scaleFor(800).ppm).toBe(1.4);
    expect(scaleFor(1280).ppm).toBe(1.5);
  });
  it('폰: 1시간 81px', () => {
    expect(scaleFor(390).ppm * 60).toBeCloseTo(81);
  });
  it('폰·태블릿·PC 모두 30분 블록 = 이름/시간 두 줄, 20분 = 한 줄, 10분 = 색만', () => {
    for (const w of [390, 800, 1280]) {
      const sc = scaleFor(w);
      const mode = (min: number) => planBlockText({ heightPx: min * sc.ppm - 2, font: { name: sc.font.name, time: sc.font.time, item: sc.font.item, min: sc.font.min }, itemCount: 0 }).mode;
      expect(mode(30)).toBe('full');
      expect(mode(20)).toBe('one');
      expect(mode(10)).toBe('none');
    }
  });
});
