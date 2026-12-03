// A4 인쇄 페이지 나누기(PROMPTS_17 3장, 시안 harin_print_v1). 순수 함수.
// 자동: 숙제가 다 들어가는 1분당 높이 → 한 장에 들어가면 1장(종이를 채우게 키움) → 안 들어가면 2장(같은 1분당 높이, 블록이 걸치지 않는 시각에서 나눔)
// → 2장으로도 안 되면 그때만 줄이고 "+N개". 한 장에 맞추기: 항상 1장(작아질 수 있음).
import { PRINT_METRICS, blockNeedM, oneLineNeedM } from './posterFit.ts';

/** A4(794×1123px) 안쪽: 여백 9mm(≈34px) 뺀 크기 */
export const A4 = { w: 726, h: 1050 };
const M = PRINT_METRICS;

/** 쪽 위·아래 고정 영역(px, 어림 — 실제 PDF로 확인) */
export const PRINT_FIXED = {
  /** 제목 40 + 부제 + 요일 머리(숙제 N분 포함) */
  head1: 128,
  /** 이어지는 쪽: 작은 제목 + 요일 머리 */
  head2: 70,
  /** 범례 */
  legend: 40,
  /** 어림 오차 여유 */
  slack: 14,
};
export const printWeekendHeight = (chipRows: number) => 70 + Math.max(1, chipRows) * 21;

export interface PrintBlockSpec {
  weekday: number;
  start: number;
  end: number;
  itemCount: number;
}

export interface PrintPage {
  from: number;
  to: number;
}

export interface PrintPlan {
  pages: PrintPage[];
  /** 쪽마다 같은 1분당 높이(px/분) */
  ppm: number;
  /** 2쪽으로도 안 들어가 줄였는가(그때만 "+N개") */
  overflow: boolean;
  /** 쪽 경계에 걸친 블록 수(0이어야 정상) */
  crossing: number;
}

const need = (blocks: PrintBlockSpec[]) => Math.max(0.6, ...blocks.filter((b) => b.itemCount > 0).map((b) => (blockNeedM(M, b.itemCount) + 3) / (b.end - b.start)));

/** 시각 t에 걸친(start < t < end) 블록 수 */
const crossingAt = (blocks: { start: number; end: number }[], t: number) => blocks.filter((b) => b.start < t && t < b.end).length;

export function planPrint(o: {
  range: { start: number; end: number };
  blocks: PrintBlockSpec[];
  /** 이동 블록(블록처럼 쪽을 가로지르면 안 됨) */
  travel?: { start: number; end: number }[];
  weekendRows: number;
  mode: 'auto' | 'fit';
}): PrintPlan {
  const { range } = o;
  const span = range.end - range.start;
  const all = [...o.blocks, ...(o.travel ?? [])];
  const wk = printWeekendHeight(o.weekendRows);
  const cap1only = A4.h - PRINT_FIXED.head1 - wk - PRINT_FIXED.legend - PRINT_FIXED.slack;
  const needPpm = need(o.blocks);
  // 한 장에 맞추기
  if (o.mode === 'fit') {
    return { pages: [{ from: range.start, to: range.end }], ppm: Math.min(2.2, cap1only / span), overflow: cap1only / span < needPpm, crossing: 0 };
  }
  // 자동 1) 한 장에 숙제가 다 들어가는가
  if (span * needPpm <= cap1only) {
    return { pages: [{ from: range.start, to: range.end }], ppm: Math.min(2.2, cap1only / span), overflow: false, crossing: 0 };
  }
  // 자동 2) 2장: 나누는 시각 = 걸친 블록이 없는 10분 시각 중, 두 장이 같은 1분당 높이로 가장 크게(고르게) 차는 곳
  const cap1 = A4.h - PRINT_FIXED.head1 - PRINT_FIXED.slack;
  const cap2 = A4.h - PRINT_FIXED.head2 - wk - PRINT_FIXED.legend - PRINT_FIXED.slack;
  let best: { t: number; ppm: number; cross: number } | null = null;
  for (let t = Math.ceil((range.start + 60) / 10) * 10; t <= range.end - 60; t += 10) {
    const cross = crossingAt(all, t);
    const ppm = Math.min(cap1 / (t - range.start), cap2 / (range.end - t));
    // 걸치는 블록이 없는 곳 우선, 같으면 1분당 높이가 큰 곳
    if (!best || cross < best.cross || (cross === best.cross && ppm > best.ppm)) best = { t, ppm, cross };
  }
  if (!best) return { pages: [{ from: range.start, to: range.end }], ppm: Math.min(2.2, cap1only / span), overflow: true, crossing: 0 };
  const ppm = Math.min(2.2, best.ppm);
  return { pages: [{ from: range.start, to: best.t }, { from: best.t, to: range.end }], ppm, overflow: ppm < needPpm, crossing: best.cross };
}

/** 쪽 범위 안에서 블록 높이(px)에 들어가는 한 줄 블록인가 */
export const printOneLineNeed = () => oneLineNeedM(M);
