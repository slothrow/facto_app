// 저장 이미지·A4 인쇄(하린이가 보는 그림)의 블록 크기 계산과 이미지 세로 크기 계산(PROMPTS_14·15·17). 순수 함수.
// 이미지 규칙: ① 숙제가 가장 많은 블록이 다 들어가는 1분당 높이를 먼저 정한다 ② 그 결과가 1920보다 작으면 남는 공간까지 써서 1920을 채운다
// ③ 1920~2400이면 그 높이로 늘린다 ④ 2400을 넘을 때만 2400에 맞춰 줄이고, 그때만 "+N개 더"와 아래 목록을 쓴다.

export const POSTER_W = 1080;
export const POSTER_H = 1920;
export const POSTER_MAX_H = 2400;

/** 블록 모양·글자 크기 한 벌(이미지용 / 인쇄용). 모든 값은 px */
export interface PosterMetrics {
  font: { name: number; time: number; item: number; min: number; oneName: number; oneTime: number; oneIcon: number; icon: number };
  /** 블록 테두리 */
  border: number;
  padX: number;
  padY: number;
  radius: number;
  /** 아이콘 위치(오른쪽 위) */
  iconRight: number;
  iconTop: number;
  /** 숙제 줄 */
  itemGap: number;
  itemRadius: number;
  itemPadX: number;
  /** 숙제 목록 위 간격 */
  ulMargin: number;
  nameLH: number;
  itemLH: number;
}

/** 이미지(1080 폭) */
export const IMAGE_METRICS: PosterMetrics = {
  font: { name: 26, time: 20, item: 23, min: 20, oneName: 23, oneTime: 18, oneIcon: 28, icon: 36 },
  border: 2, padX: 9, padY: 5, radius: 14, iconRight: 7, iconTop: 6, itemGap: 2, itemRadius: 8, itemPadX: 7, ulMargin: 4, nameLH: 1.2, itemLH: 1.25,
};

/** A4 인쇄(794×1123px 기준, 시안 harin_print_v1) */
export const PRINT_METRICS: PosterMetrics = {
  font: { name: 13, time: 10.5, item: 11.5, min: 10, oneName: 12, oneTime: 10, oneIcon: 13, icon: 17 },
  border: 1, padX: 5, padY: 3, radius: 7, iconRight: 4, iconTop: 3, itemGap: 1, itemRadius: 4, itemPadX: 4, ulMargin: 2, nameLH: 1.2, itemLH: 1.25,
};

/** 이미지 글자 크기(px, 앱과 다른 이미지 전용 규칙) */
export const POSTER_FONT = IMAGE_METRICS.font;

/** 이름 + 시간 두 줄까지만 들어가는 블록 높이(숙제 줄 없음) */
export const blockNeedM = (m: PosterMetrics, itemCount: number) =>
  2 * m.border + 2 * m.padY + m.font.name * m.nameLH + m.font.time * m.nameLH + (itemCount > 0 ? m.ulMargin + itemCount * (m.font.item * m.itemLH + m.itemGap) : 0);

/** 한 줄 블록 높이(이름 + 시작 시각 한 줄) */
export const oneLineNeedM = (m: PosterMetrics) => 2 * m.border + m.font.oneName * m.nameLH + 4;

/** 줄여서 저장하는 이미지(overflow)에서 블록 높이에 들어가는 숙제 줄 수. 넘치면 "+N개 더" 한 줄 자리를 남긴다 */
export function visibleItemsM(m: PosterMetrics, heightPx: number, itemCount: number): { shown: number; more: number } {
  if (itemCount === 0) return { shown: 0, more: 0 };
  if (heightPx < blockNeedM(m, 0)) return { shown: 0, more: itemCount }; // 이름·시간 두 줄도 안 들어가는 블록: 숙제는 모두 아래 목록으로
  const itemH = m.font.item * m.itemLH + m.itemGap;
  const avail = heightPx - blockNeedM(m, 0) - m.ulMargin;
  if (itemCount * itemH <= avail) return { shown: itemCount, more: 0 };
  const fit = Math.max(0, Math.floor((avail - m.font.min * m.itemLH) / itemH));
  return { shown: fit, more: itemCount - fit };
}

// ---- 이미지용 짧은 이름(예전 이름 그대로 유지) ----
export const blockNeed = (itemCount: number) => blockNeedM(IMAGE_METRICS, itemCount);
export const oneLineNeed = () => oneLineNeedM(IMAGE_METRICS);
export const posterVisibleItems = (heightPx: number, itemCount: number) => visibleItemsM(IMAGE_METRICS, heightPx, itemCount);

/** 위·아래 고정 영역(px) */
export const POSTER_FIXED = { pad: 100, title: 150, dayHead: 96, legend: 100 };
/** 주말 칸 높이(칩 줄 수 0~3) */
export const weekendHeight = (chipRows: number) => 130 + Math.max(1, chipRows) * 58;
/** "칸에 다 못 넣은 숙제" 목록 높이(어림) */
export const hiddenListHeight = (lines: number) => (lines > 0 ? 50 + lines * 38 : 0);

export interface PosterBlockSpec {
  minutes: number;
  itemCount: number;
}

export interface PosterPlan {
  ppm: number;
  height: number;
  /** 2400을 넘어서 줄였는가(그때만 "+N개 더"·숨은 숙제 목록) */
  overflow: boolean;
}

export function planPoster(o: { span: number; blocks: PosterBlockSpec[]; weekendRows: number; hiddenLines?: (ppm: number) => number }): PosterPlan {
  const fixed = POSTER_FIXED.pad + POSTER_FIXED.title + POSTER_FIXED.dayHead + POSTER_FIXED.legend + weekendHeight(o.weekendRows);
  const withItems = o.blocks.filter((b) => b.itemCount > 0);
  const need = Math.max(0.9, ...withItems.map((b) => (blockNeed(b.itemCount) + 6) / b.minutes));
  const content = fixed + o.span * need;
  if (content <= POSTER_H) return { ppm: Math.min(2.6, (POSTER_H - fixed) / o.span), height: POSTER_H, overflow: false };
  if (content <= POSTER_MAX_H) return { ppm: need, height: Math.ceil(content), overflow: false };
  // 2400을 넘는다: 2400에 맞춰 줄이고 숨은 숙제 목록 자리를 뺀다
  let ppm = (POSTER_MAX_H - fixed) / o.span;
  for (let i = 0; i < 3; i++) ppm = Math.max(0.9, (POSTER_MAX_H - fixed - hiddenListHeight(o.hiddenLines?.(ppm) ?? 0)) / o.span);
  return { ppm, height: POSTER_MAX_H, overflow: true };
}
