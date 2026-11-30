// 하린이 시간표 이미지용 "글자 우선" 세로 배치(SPEC_harin 21장). 순수 함수.
// 시간 비율대로 블록 높이를 정하면 글자가 잘리므로, 글자가 필요한 높이(need)만큼 그 시간 구간을 늘리고
// 나머지 구간을 줄여서 전체 높이(gridH)에 맞춘다. 요일마다 시간 눈금이 같아야 해서 모든 요일이 하나의 늘임표를 같이 쓴다.
// 10분 칸마다 가중치(weight)를 두고, y(분) = u × (그 분 앞의 가중치 합). 가중치 1 = 시간 비율대로.

export interface LayoutBlock {
  id: string;
  /** 시작·끝(분, 10분 단위) */
  start: number;
  end: number;
  /** 글자가 필요한 높이(px) */
  need: number;
}

export interface ElasticLayout {
  /** 모든 블록의 need를 채우고 gridH 안에 들어가면 true */
  ok: boolean;
  /** 분 → y(px). 시간표 맨 위 = 0 */
  yOf: (minute: number) => number;
  /** 전체 높이(px, ≤ gridH) */
  total: number;
  /** 10분 칸의 높이(px) */
  slotHeights: number[];
}

const SLOT = 10;

function buildWeights(n: number, blocks: { s: number; e: number; need: number }[], u: number): { w: number[]; total: number } {
  const w = new Array<number>(n).fill(1);
  for (let iter = 0; iter < 80; iter++) {
    let changed = false;
    for (const b of blocks) {
      let sum = 0;
      for (let i = b.s; i < b.e; i++) sum += w[i];
      const h = u * sum;
      if (h < b.need - 0.01) {
        const f = b.need / h;
        for (let i = b.s; i < b.e; i++) w[i] *= f;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return { w, total: u * w.reduce((a, b) => a + b, 0) };
}

/**
 * 늘임표 계산. 블록 높이가 모자라면 그 시간 칸을 늘리고, 전체가 gridH를 넘으면 시간 비율(u)을 줄여서 맞춘다.
 * 글자가 필요한 높이만으로도 gridH를 넘으면 ok=false(글자를 줄이거나 상세 목록으로 넘겨야 한다).
 */
export function elasticLayout(opts: { start: number; end: number; blocks: LayoutBlock[]; gridH: number }): ElasticLayout {
  const { start, end, gridH } = opts;
  const n = Math.max(1, Math.round((end - start) / SLOT));
  const blocks = opts.blocks
    .map((b) => ({ s: Math.max(0, Math.round((b.start - start) / SLOT)), e: Math.min(n, Math.round((b.end - start) / SLOT)), need: b.need }))
    .filter((b) => b.e > b.s);
  const u0 = gridH / n;

  const make = (w: number[], u: number, ok: boolean): ElasticLayout => {
    const slotHeights = w.map((x) => x * u);
    const cum = [0];
    for (const h of slotHeights) cum.push(cum[cum.length - 1] + h);
    const yOf = (minute: number) => {
      const t = (minute - start) / SLOT;
      if (t <= 0) return 0;
      if (t >= n) return cum[n];
      const i = Math.floor(t);
      return cum[i] + (t - i) * slotHeights[i];
    };
    return { ok, yOf, total: cum[n], slotHeights };
  };

  const natural = buildWeights(n, blocks, u0);
  if (natural.total <= gridH + 0.5) return make(natural.w, u0, true);

  // 시간 비율을 줄여 가며 gridH에 맞는 가장 큰 u를 찾는다
  const floor = buildWeights(n, blocks, 1e-4);
  if (floor.total > gridH + 0.5) return make(floor.w, 1e-4, false);
  let lo = 1e-4;
  let hi = u0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (buildWeights(n, blocks, mid).total <= gridH) lo = mid;
    else hi = mid;
  }
  const best = buildWeights(n, blocks, lo);
  return make(best.w, lo, true);
}

/** 이 블록의 시각 구간이 겹치는 다른 블록이 있는지(같은 요일 안) — 늘임표 없이 겹침만 확인할 때 */
export const overlaps = (a: Pick<LayoutBlock, 'start' | 'end'>, b: Pick<LayoutBlock, 'start' | 'end'>) => a.start < b.end && b.start < a.end;

export interface GrowLayout extends Omit<ElasticLayout, 'ok'> {
  /** y(px) → 분(10분 단위로 가장 가까운 칸 경계) */
  minuteAt: (y: number) => number;
}

/**
 * 11단계: 줄어들지 않는 늘임표. 시간 비율(unit = 1분당 px)을 기본으로 하고, 글자가 모자란 블록의 시간 구간만 늘린다.
 * 전체 높이는 필요한 만큼 커진다(폰 시간표 화면·이미지). 모든 요일이 같은 시간 눈금을 쓴다.
 */
export function growLayout(opts: { start: number; end: number; blocks: LayoutBlock[]; unit: number }): GrowLayout {
  const { start, end, unit } = opts;
  const n = Math.max(1, Math.round((end - start) / SLOT));
  const blocks = opts.blocks
    .map((b) => ({ s: Math.max(0, Math.round((b.start - start) / SLOT)), e: Math.min(n, Math.round((b.end - start) / SLOT)), need: b.need }))
    .filter((b) => b.e > b.s);
  const u = unit * SLOT;
  const { w } = buildWeights(n, blocks, u);
  const slotHeights = w.map((x) => x * u);
  const cum = [0];
  for (const h of slotHeights) cum.push(cum[cum.length - 1] + h);
  const yOf = (minute: number) => {
    const t = (minute - start) / SLOT;
    if (t <= 0) return 0;
    if (t >= n) return cum[n];
    const i = Math.floor(t);
    return cum[i] + (t - i) * slotHeights[i];
  };
  const minuteAt = (y: number) => {
    if (y <= 0) return start;
    if (y >= cum[n]) return start + n * SLOT;
    let i = 0;
    while (i < n - 1 && cum[i + 1] <= y) i++;
    const frac = slotHeights[i] > 0 ? (y - cum[i]) / slotHeights[i] : 0;
    return start + (i + Math.round(frac)) * SLOT;
  };
  return { yOf, total: cum[n], slotHeights, minuteAt };
}
