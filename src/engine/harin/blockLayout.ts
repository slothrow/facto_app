// 시간표 블록 안 글자 줄 수 계산(DESIGN.md 블록 규칙). 높이를 늘려 맞추지 않고, 안 들어가는 숙제는 "+N개 더"로 둔다. 순수 함수.
import { toMinutes } from '../classTime.ts';

/** 블록 안 줄 높이 배율 */
export const LINE_RATIO = 1.22;
/** 블록 위·아래 안쪽 여백(px, 한쪽) */
export const BLOCK_PAD_Y = 3;
/** 이 높이(px)보다 작으면 칸 아이콘을 숨긴다 */
export const ICON_MIN_HEIGHT = 62;

export interface BlockFont {
  name: number;
  time: number;
  item: number;
  min: number;
}

/** 블록 안 표시 방식: full = 이름·시간·숙제, one = 한 줄(이름 + 시작 시각), none = 색만 */
export type BlockMode = 'full' | 'one' | 'none';

export interface BlockTextPlan {
  mode: BlockMode;
  /** 시간 줄을 보일지(full일 때만). 숙제가 다 안 들어가면 시간 줄을 빼고 숙제를 먼저 보인다 */
  showTime: boolean;
  /** 보이는 숙제 줄 수 */
  fit: number;
  /** "+N개 더"의 N(0이면 줄 없음) */
  more: number;
}

export function planBlockText(o: { heightPx: number; font: BlockFont; itemCount: number }): BlockTextPlan {
  const { heightPx, font, itemCount } = o;
  // 짧은 블록: 이름 + 시간 두 줄이 안 들어가면 한 줄(이름 + 시작 시각), 한 줄도 안 들어가면(10분) 색만
  if (heightPx < font.name * 2.6) return { mode: heightPx >= font.name * LINE_RATIO + 2 ? 'one' : 'none', showTime: false, fit: 0, more: 0 };
  const inner = heightPx - BLOCK_PAD_Y * 2;
  const nameH = font.name * LINE_RATIO;
  const timeH = font.time * LINE_RATIO;
  const itemH = font.item * LINE_RATIO + 1;
  const moreH = font.min * LINE_RATIO + 1;
  // 숙제가 없으면 지금처럼 이름 + 시간
  if (itemCount === 0) return { mode: 'full', showTime: true, fit: 0, more: 0 };
  // 1) 이름 + 시간 + 숙제 전부가 들어가면 그대로
  const availWithTime = inner - nameH - timeH - 2;
  if (itemCount * itemH <= availWithTime) return { mode: 'full', showTime: true, fit: itemCount, more: 0 };
  // 2) 안 들어가면 시간 줄을 빼고 이름 + 숙제(몇 시인지는 왼쪽 시간 눈금으로 보인다)
  const avail = inner - nameH - 2;
  if (itemCount * itemH <= avail) return { mode: 'full', showTime: false, fit: itemCount, more: 0 };
  // 3) 그래도 안 들어가면 들어가는 만큼 + "+N개 더"
  const fit = Math.max(0, Math.floor((avail - moreH) / itemH));
  if (fit === 0 && avail < moreH) return { mode: 'full', showTime: false, fit: 0, more: 0 };
  return { mode: 'full', showTime: false, fit, more: itemCount - fit };
}

/** 시간 줄: 칸 폭에 안 들어가면 시작 시각만 "10:00~" (글자 폭은 숫자 약 0.56em로 어림) */
export function timeParts(start: string, end: string): { full: string; short: string } {
  const h12 = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`;
  };
  return { full: `${h12(start)}~${h12(end)}`, short: `${h12(start)}~` };
}

/** 어림 판단(테스트·서버용). 화면은 실제 글자 폭을 재서 정한다(BlockBox의 TimeLine) */
export function timeLabel(start: string, end: string, timePx: number, availPx: number): string {
  const { full, short } = timeParts(start, end);
  return full.length * timePx * 0.56 <= availPx ? full : short;
}

/** 시간 축: 분 → 위에서부터의 높이(px). 항상 일정 비율(선형) */
export const yOfMinute = (minute: number, startMinute: number, ppm: number) => (minute - startMinute) * ppm;

/** 정시 눈금 라벨 "2시" */
export const hourLabel = (minute: number) => {
  const h = Math.floor(minute / 60);
  return `${h > 12 ? h - 12 : h}시`;
};

/** 보이는 범위 안(시작 제외) 정시 목록 */
export function hourMarks(start: number, end: number): number[] {
  const out: number[] = [];
  for (let m = Math.ceil((start + 1) / 60) * 60; m < end; m += 60) out.push(m);
  return out;
}

export const minutesBetween = (a: string, b: string) => toMinutes(b) - toMinutes(a);
