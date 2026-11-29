// 하린이 시간표 블록 편집 상태: 조작은 바로 자동 저장, 이번 접속 중 되돌리기/다시 실행(최대 50개, PC Ctrl+Z / Ctrl+Y).
// 편성 시뮬레이터(useSimEditor)와 같은 방식. 시간표를 바꾸면 기록을 비운다.
// 9단계: 블록 안 할 일(kid_block_items)도 블록과 함께 되돌린다(블록을 지웠다 되돌리면 할 일도 돌아온다).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRoster } from '../../app/RosterContext.tsx';
import { itemsOfBlocks } from '../../engine/harin/index.ts';
import type { KidBlockItemRow, KidBlockRow } from '../../storage/rosterTypes.ts';
import { blocksChange, blocksOf, isEmptyChange, itemsChange, mergeChanges } from './harinModel.ts';

const MAX_HISTORY = 50;

interface Snap {
  blocks: KidBlockRow[];
  items: KidBlockItemRow[];
}

export function useHarinEditor(timetableId: string | null) {
  const { roster, mutate } = useRoster();
  const blocks = useMemo(() => (timetableId ? blocksOf(roster, timetableId) : []), [roster, timetableId]);
  const items = useMemo(() => itemsOfBlocks(roster.kidBlockItems, blocks), [roster.kidBlockItems, blocks]);
  const [past, setPast] = useState<Snap[]>([]);
  const [future, setFuture] = useState<Snap[]>([]);
  const ref = useRef<Snap>({ blocks, items });
  ref.current = { blocks, items };

  useEffect(() => {
    setPast([]);
    setFuture([]);
  }, [timetableId]);

  const save = useCallback(
    (from: Snap, to: Snap, message = '') => {
      const change = mergeChanges(blocksChange(from.blocks, to.blocks), itemsChange(from.items, to.items));
      if (!isEmptyChange(change)) void mutate(change, message);
    },
    [mutate],
  );

  /**
   * 조작 하나 저장(되돌리기 기록에 남김).
   * nextItems를 안 주면 지금 할 일 중 남은 블록의 것만 그대로 둔다(블록을 지우면 그 블록의 할 일도 함께 지운다).
   */
  const apply = useCallback(
    (nextBlocks: KidBlockRow[], message = '', nextItems?: KidBlockItemRow[]) => {
      const cur = ref.current;
      const ids = new Set(nextBlocks.map((b) => b.id));
      const items2 = (nextItems ?? cur.items).filter((i) => ids.has(i.blockId));
      setPast((p) => [...p, cur].slice(-MAX_HISTORY));
      setFuture([]);
      save(cur, { blocks: nextBlocks, items: items2 }, message);
    },
    [save],
  );

  const undo = useCallback(() => {
    const prev = past[past.length - 1];
    if (!prev) return;
    const cur = ref.current;
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [cur, ...f]);
    save(cur, prev, '되돌렸어요');
  }, [past, save]);

  const redo = useCallback(() => {
    const next = future[0];
    if (!next) return;
    const cur = ref.current;
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, cur].slice(-MAX_HISTORY));
    save(cur, next, '다시 했어요');
  }, [future, save]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  return { blocks, items, apply, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 };
}
