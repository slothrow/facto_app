// 숙제 → 시간표 블록 자동 연결(11단계). 숙제 화면에서 정한 "하는 날"이 시간표의 도서관/공부·학원 블록 아래에 바로 뜬다.
// 규칙(요일마다):
//  - 그날 하는 숙제(사용 중) 중, 그날 어느 블록에 "숙제 고르기"로 이미 넣은 것(연결된 할 일)은 건너뛴다.
//  - 학원 연결 숙제(activityId)는 그날 그 학원 블록이 있으면 그 블록 아래에.
//  - 나머지는 그날 "숙제" 종류 블록(도서관/공부·저녁 공부 등) 중 가장 이른 블록 아래에.
//  - 붙일 블록이 없으면 블록에는 안 뜨고, 화면 위 "해야 할 숙제"에서만 보인다.
import type { KidBlockItemRow, KidBlockRow, KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { toMinutes } from '../classTime.ts';
import { homeworkAppliesOn } from './homework.ts';

export interface AutoPlacement {
  homework: KidHomeworkRow;
  weekday: number;
  /** 붙은 블록 id, 없으면 null */
  blockId: string | null;
}

export function autoHomeworkPlacements(opts: {
  /** 요일(1~5)별 날짜: 인덱스 0 = 월 */
  weekDates: string[];
  blocks: Pick<KidBlockRow, 'id' | 'weekday' | 'startTime' | 'categoryId' | 'activityId'>[];
  items: Pick<KidBlockItemRow, 'blockId' | 'homeworkId'>[];
  homeworks: KidHomeworkRow[];
  /** "숙제" 종류 id(없으면 null) */
  studyCategoryId: string | null;
}): AutoPlacement[] {
  const { weekDates, blocks, items, homeworks, studyCategoryId } = opts;
  const out: AutoPlacement[] = [];
  const active = homeworks.filter((h) => h.active).sort((a, b) => a.sort - b.sort);
  for (let wd = 1; wd <= weekDates.length; wd++) {
    const date = weekDates[wd - 1];
    const day = blocks.filter((b) => b.weekday === wd).sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
    const dayIds = new Set(day.map((b) => b.id));
    const linked = new Set(items.filter((i) => i.homeworkId && dayIds.has(i.blockId)).map((i) => i.homeworkId as string));
    const study = studyCategoryId ? day.find((b) => b.categoryId === studyCategoryId) : undefined;
    for (const h of active) {
      if (!homeworkAppliesOn(h, date)) continue;
      const academy = h.activityId ? day.find((b) => b.activityId === h.activityId) : undefined;
      const target = linked.has(h.id) ? undefined : (academy ?? study);
      // 이미 블록에 연결된 숙제는 블록의 할 일로 보이므로 여기서는 붙이지 않는다(위 목록에는 그 블록 이름과 함께 나온다)
      const placed = linked.has(h.id) ? (items.find((i) => i.homeworkId === h.id && dayIds.has(i.blockId))?.blockId ?? null) : (target?.id ?? null);
      out.push({ homework: h, weekday: wd, blockId: placed });
    }
  }
  return out;
}

/** 블록에 자동으로 붙는 숙제(연결된 할 일로 이미 들어간 것은 제외) */
export function autoHomeworkOfBlock(placements: AutoPlacement[], items: Pick<KidBlockItemRow, 'blockId' | 'homeworkId'>[], blockId: string): KidHomeworkRow[] {
  const linkedHere = new Set(items.filter((i) => i.blockId === blockId && i.homeworkId).map((i) => i.homeworkId as string));
  return placements.filter((p) => p.blockId === blockId && !linkedHere.has(p.homework.id)).map((p) => p.homework);
}
