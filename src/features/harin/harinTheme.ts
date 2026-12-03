// 하린 시간표 색·글자 크기·시간 축을 한 곳에서 정한다(docs/harin/DESIGN.md). 모든 하린 컴포넌트는 이 값만 쓴다.
import { useEffect, useState } from 'react';
import type { KidActivityRow, KidCategoryRow } from '../../storage/rosterTypes.ts';

export const HARIN_COLORS = {
  bg: '#FBF8F3',
  surface: '#FFFFFF',
  line: '#EDE7DD',
  line2: '#F4EFE7',
  ink: '#2B2622',
  ink2: '#6E655D',
  ink3: '#9A9088',
  accent: '#E0607E',
  accentSoft: '#FCE8EE',
  /** 숙제 합계 글자 */
  studyInk: '#7A5A00',
  /** 빈 시간 합계 글자 */
  freeInk: '#3F7A4A',
  travelA: '#EFEAE2',
  travelB: '#F8F5F0',
} as const;

export type KindId = 'school' | 'academy' | 'study' | 'meal' | 'rest' | 'home' | 'sleep';
export interface Palette {
  bg: string;
  ink: string;
}

/** 종류 색(바탕 + 같은 계열 진한 글자) */
export const KIND_PALETTE: Record<KindId, Palette & { label: string }> = {
  school: { bg: '#ECE7DE', ink: '#5E554B', label: '학교' },
  academy: { bg: '#D7E8F8', ink: '#24527F', label: '학원' },
  study: { bg: '#FFF0C4', ink: '#7A5A00', label: '공부·숙제' },
  meal: { bg: '#FBE1D3', ink: '#8A4325', label: '식사' },
  rest: { bg: '#DDF0DF', ink: '#2F6A38', label: '휴식·자유' },
  home: { bg: '#E7DFF6', ink: '#4D3A85', label: '집 수업' },
  sleep: { bg: '#E3E7EE', ink: '#47526A', label: '기타·잘 준비' },
};

/** 기본 종류 이름 → 시안 종류 */
const KIND_OF_NAME: Record<string, KindId> = { 학교: 'school', 학원: 'academy', 숙제: 'study', 식사: 'meal', 휴식: 'rest', 자체수업: 'home', 체험학습: 'rest', 기타: 'sleep' };
/** 예전에 앱이 넣어 준 기본 색(사용자가 바꾸지 않았으면 시안 색으로 보여 준다. 바꿨으면 그 색을 존중한다) */
const OLD_SEED_COLOR: Record<string, string> = {
  학원: '#fbcfe8', 식사: '#fed7aa', 휴식: '#d9f99d', 숙제: '#bae6fd', 기타: '#e9d5ff', 학교: '#b9e4d6', 자체수업: '#fde68a', 체험학습: '#c7d2fe',
};

/** 바탕색에서 같은 계열의 진한 글자색을 만든다 */
export function inkOf(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return HARIN_COLORS.ink;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(((h * 60 + 360) % 360));
  const s = Math.round(Math.min(0.55, d ? d / (1 - Math.abs(2 * ((max + min) / 2) - 1) || 1) : 0) * 100);
  return `hsl(${h} ${Math.max(s, 25)}% 26%)`;
}

/** 학원 색 팔레트(바탕/글자). 학원마다 하나씩 고른다 */
export const ACADEMY_PALETTE: (Palette & { name: string })[] = [
  { name: '하늘', bg: '#D7E8F8', ink: '#24527F' },
  { name: '민트', bg: '#CDEDE6', ink: '#1F6658' },
  { name: '라일락', bg: '#E2DDF7', ink: '#4B3F8F' },
  { name: '복숭아', bg: '#FBDCD6', ink: '#8A3A2E' },
  { name: '연두', bg: '#E3F0CF', ink: '#4A6A1F' },
  { name: '모래', bg: '#F1E6CF', ink: '#6E5520' },
];

/** 학원의 색: 저장된 색이 팔레트에 있으면 그것, 아니면(예전 색) 만든 순서(rank)대로 팔레트를 하나씩 */
export function academyPalette(color: string | undefined, rank: number): Palette {
  const hit = ACADEMY_PALETTE.find((p) => p.bg.toLowerCase() === (color ?? '').toLowerCase());
  return hit ?? ACADEMY_PALETTE[((rank % ACADEMY_PALETTE.length) + ACADEMY_PALETTE.length) % ACADEMY_PALETTE.length];
}

/** 블록 테두리 1px(같은 계열 진한 색 30%) — 다른 종류 색과 겹쳐 보이지 않게 */
export const blockBorder = (p: Palette) => `1px solid color-mix(in srgb, ${p.ink} 30%, transparent)`;

/** 블록(종류·학원)의 바탕·글자색. academyRank = 학원을 만든 순서(0부터) */
export function paletteOf(category: Pick<KidCategoryRow, 'name' | 'color' | 'isActivity' | 'isTravel'> | undefined, activity?: Pick<KidActivityRow, 'color'>, academyRank = 0): Palette {
  if (!category) return { bg: '#E3E7EE', ink: KIND_PALETTE.sleep.ink };
  if (category.isActivity || activity) return academyPalette(activity?.color, academyRank);
  const kind = KIND_OF_NAME[category.name];
  const seed = OLD_SEED_COLOR[category.name];
  if (kind && (!seed || category.color.toLowerCase() === seed)) return KIND_PALETTE[kind];
  return { bg: category.color, ink: inkOf(category.color) };
}

// ---------------------------------------------------------------
// 화면 크기 단계
// ---------------------------------------------------------------

export type HarinSize = 'phone' | 'tablet' | 'pc';

export interface HarinScale {
  size: HarinSize;
  /** 글자 크기(px) */
  font: { name: number; time: number; item: number; min: number; day: number; summary: number; axis: number };
  /** 1분당 높이(px). 시간 축은 항상 선형 */
  ppm: number;
  axisW: number;
  gap: number;
  /** 칸 아이콘 크기(px) */
  icon: number;
}

const PHONE: HarinScale = { size: 'phone', font: { name: 11.5, time: 9.5, item: 10, min: 8, day: 15, summary: 10.5, axis: 10.5 }, ppm: 1.0, axisW: 28, gap: 3, icon: 22 };
const PC: HarinScale = { size: 'pc', font: { name: 15, time: 12.5, item: 13, min: 11.5, day: 17, summary: 11.5, axis: 12 }, ppm: 1.12, axisW: 44, gap: 6, icon: 34 };
const r1 = (n: number) => Math.round(n * 10) / 10;
const TABLET: HarinScale = {
  size: 'tablet',
  font: Object.fromEntries(Object.entries(PC.font).map(([k, v]) => [k, r1(v * 0.9)])) as HarinScale['font'],
  ppm: 1.06,
  axisW: 40,
  gap: 5,
  icon: 30,
};

/** 화면 폭(px) → 크기 단계 */
export const scaleFor = (width: number): HarinScale => (width >= 1024 ? PC : width >= 768 ? TABLET : PHONE);

/** 화면 폭으로 한 번에 정해지는 크기·글자·1분당 높이 */
export function useHarinScale(): HarinScale {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 390 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return scaleFor(w);
}

/** 이동 빗금 */
export const TRAVEL_BG = `repeating-linear-gradient(135deg, ${HARIN_COLORS.travelA} 0 5px, ${HARIN_COLORS.travelB} 5px 10px)`;
