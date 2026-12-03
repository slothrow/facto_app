// 요일 머리글 합계: 숙제 N분 / 빈 N분, 그리고 시간 안 정한 숙제(PROMPTS_12 5·6장). 화면·DB와 분리.
import { toMinutes } from '../classTime.ts';
import { homeworkAppliesOn } from './homework.ts';
import type { KidBlockItemRow, KidBlockRow, KidHomeworkRow } from '../../storage/rosterTypes.ts';

/** 빈 시간이 이 분 이상이어야 "빈 시간"으로 센다 */
export const MIN_FREE_GAP = 30;

/**
 * 빈 시간 합(머리글용): 그날 첫 일정(앞 이동 포함) 시작 ~ 마지막 일정(뒤 이동 포함) 끝 사이에서 30분 이상 비어 있는 구간의 합.
 * 격자에는 그리지 않는다.
 */
export function freeMinutes(dayBlocks: { startTime: string; endTime: string }[], travel: { startTime: string; endTime: string }[] = []): number {
  const occ = [...dayBlocks, ...travel].map((b) => [toMinutes(b.startTime), toMinutes(b.endTime)] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let free = 0;
  let reach = occ.length ? occ[0][1] : 0;
  for (let i = 1; i < occ.length; i++) {
    const gap = occ[i][0] - reach;
    if (gap >= MIN_FREE_GAP) free += gap;
    reach = Math.max(reach, occ[i][1]);
  }
  return free;
}

/** 그날(블록들) 안에 들어간 숙제·할 일 예상 시간 합 */
export function homeworkMinutes(dayBlocks: Pick<KidBlockRow, 'id'>[], items: Pick<KidBlockItemRow, 'blockId' | 'minutes'>[]): number {
  const ids = new Set(dayBlocks.map((b) => b.id));
  return items.reduce((sum, i) => (ids.has(i.blockId) ? sum + (i.minutes ?? 0) : sum), 0);
}

/**
 * 시간 안 정한 숙제: 그 날짜에 하는 날로 지정됐지만 그 요일의 어떤 블록에도 들어가지 않은 숙제.
 * (하는 날 자동 붙기는 블록 안에 넣지 않고 이렇게 알려 준다)
 */
export function unplacedHomeworks(opts: {
  weekday: number;
  date: string;
  blocks: Pick<KidBlockRow, 'id' | 'weekday'>[];
  items: Pick<KidBlockItemRow, 'blockId' | 'homeworkId'>[];
  homeworks: KidHomeworkRow[];
}): KidHomeworkRow[] {
  const ids = new Set(opts.blocks.filter((b) => b.weekday === opts.weekday).map((b) => b.id));
  const placed = new Set(opts.items.filter((i) => ids.has(i.blockId) && i.homeworkId).map((i) => i.homeworkId));
  return opts.homeworks.filter((h) => h.active && homeworkAppliesOn(h, opts.date) && !placed.has(h.id)).sort((a, b) => a.sort - b.sort);
}

/** 분 → "1시간 10분"(PC) / "70분"(폰) */
export const minutesLong = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`);

/** 빈 칸 찾기: 그 요일에서 minutes(10분 단위로 올림, 최소 30)가 들어가는 첫 시작 시각. 없으면 null */
export function firstFreeStart(dayBlocks: { startTime: string; endTime: string }[], travel: { startTime: string; endTime: string }[], range: { start: number; end: number }, minutes: number): number | null {
  const len = Math.max(30, Math.ceil(minutes / 10) * 10);
  const occ = [...dayBlocks, ...travel].map((b) => [toMinutes(b.startTime), toMinutes(b.endTime)] as const);
  for (let s = range.start; s + len <= range.end; s += 10) {
    if (!occ.some(([a, e]) => s < e && a < s + len)) return s;
  }
  return null;
}
