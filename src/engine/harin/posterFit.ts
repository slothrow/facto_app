// 저장 이미지(하린이가 보는 그림)의 세로 크기 계산(PROMPTS_14·15). 순수 함수.
// 규칙: ① 숙제가 가장 많은 블록이 다 들어가는 1분당 높이를 먼저 정한다 ② 그 결과가 1920보다 작으면 남는 공간까지 써서 1920을 채운다
// ③ 1920~2400이면 그 높이로 늘린다 ④ 2400을 넘을 때만 2400에 맞춰 줄이고, 그때만 "+N개 더"와 아래 목록을 쓴다.

export const POSTER_W = 1080;
export const POSTER_H = 1920;
export const POSTER_MAX_H = 2400;

/** 이미지 글자 크기(px, 앱과 다른 이미지 전용 규칙) */
export const POSTER_FONT = { name: 26, time: 20, item: 23, min: 20, oneName: 23, oneTime: 18, oneIcon: 28, icon: 36 };
const NAME_LH = 1.2;
const ITEM_LH = 1.25;
/** 블록 테두리(2px × 2) + 위아래 안쪽 여백(5px × 2) */
const BLOCK_CHROME = 4 + 10;

/** 위·아래 고정 영역(px) */
export const POSTER_FIXED = { pad: 100, title: 150, dayHead: 96, legend: 100 };
/** 주말 칸 높이(칩 줄 수 0~3) */
export const weekendHeight = (chipRows: number) => 130 + Math.max(1, chipRows) * 58;
/** "칸에 다 못 넣은 숙제" 목록 높이(어림) */
export const hiddenListHeight = (lines: number) => (lines > 0 ? 50 + lines * 38 : 0);

/** 이름 + 시간 + 숙제 n줄이 다 들어가는 블록 높이(px) */
export const blockNeed = (itemCount: number) =>
  BLOCK_CHROME + POSTER_FONT.name * NAME_LH + POSTER_FONT.time * NAME_LH + (itemCount > 0 ? 4 + itemCount * (POSTER_FONT.item * ITEM_LH + 2) : 0);

/** 한 줄 블록 높이(이름 + 시작 시각 한 줄) */
export const oneLineNeed = () => 4 + POSTER_FONT.oneName * NAME_LH + 4;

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

/** 줄여서 저장하는 이미지(overflow)에서 블록 높이에 들어가는 숙제 줄 수. 넘치면 "+N개 더" 한 줄 자리를 남긴다 */
export function posterVisibleItems(heightPx: number, itemCount: number): { shown: number; more: number } {
  if (itemCount === 0) return { shown: 0, more: 0 };
  if (heightPx < blockNeed(0)) return { shown: 0, more: itemCount }; // 이름·시간 두 줄도 안 들어가는 블록: 숙제는 모두 아래 목록으로
  const itemH = POSTER_FONT.item * ITEM_LH + 2;
  const avail = heightPx - blockNeed(0) - 4;
  if (itemCount * itemH <= avail) return { shown: itemCount, more: 0 };
  const fit = Math.max(0, Math.floor((avail - POSTER_FONT.min * ITEM_LH) / itemH));
  return { shown: fit, more: itemCount - fit };
}
