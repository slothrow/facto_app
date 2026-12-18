// 입력칸 안의 이름표(PROMPTS_28 M3·M4): 누르면 그 자리에서 고치기, 길게 눌러(PC는 그냥) 끌면 순서 바꾸기, ×는 빼기.
// 폰 끌기는 반 끌기와 같은 방식(touch 이벤트 비수동 + 0.25초 대기, touchStep).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TOUCH_HOLD_MS, TOUCH_SLOP, touchStep } from '../roster/board/boardModel.ts';

export interface Chip {
  id: string;
  text: string;
}

export function NameChips({
  chips,
  onEdit,
  onRemove,
  onReorder,
  onFocusInput,
  children,
}: {
  chips: Chip[];
  /** 고친 글자 저장(빈 글자·쉼표 처리는 부르는 쪽) */
  onEdit: (id: string, text: string) => void;
  onRemove: (id: string, text: string) => void;
  onReorder: (ids: string[]) => void;
  onFocusInput: () => void;
  /** 맨 끝의 새 이름 입력칸 */
  children: ReactNode;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [order, setOrder] = useState<string[] | null>(null); // 끄는 중 임시 순서
  const [ghost, setGhost] = useState<{ x: number; y: number; id: string } | null>(null);
  const refs = useRef(new Map<string, HTMLElement>());
  const wrap = useRef<HTMLDivElement>(null);
  const suppress = useRef(false);
  const live = useRef({ chips, onReorder });
  live.current = { chips, onReorder };
  const pushed = useRef(false);
  const skipPop = useRef(false);

  const shown = order ? order.map((id) => chips.find((c) => c.id === id)).filter((c): c is Chip => !!c) : chips;

  // 고치기 시작/끝: 폰 뒤로가기로 취소할 수 있게 기록 한 칸을 쌓는다
  const startEdit = (c: Chip) => {
    setEditId(c.id);
    setDraft(c.text);
    try {
      history.pushState({ boardEdit: true }, '');
      pushed.current = true;
    } catch {
      /* 무시 */
    }
  };
  const endEdit = () => {
    setEditId(null);
    if (pushed.current) {
      pushed.current = false;
      skipPop.current = true;
      history.back();
    }
  };
  useEffect(() => {
    const onPop = () => {
      if (skipPop.current) {
        skipPop.current = false;
        return;
      }
      if (pushed.current) {
        pushed.current = false;
        setEditId(null); // 뒤로가기 = 고치기 취소
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const commit = () => {
    if (editId === null) return;
    const id = editId;
    const orig = chips.find((c) => c.id === id)?.text ?? '';
    endEdit();
    if (draft.trim() !== orig) onEdit(id, draft);
  };

  // ---- 끌어서 순서 바꾸기 ----
  const indexFor = (x: number, y: number, dragId: string, ids: string[]): number => {
    // 끄는 아이를 뺀 나머지 중 "포인터보다 앞에 있는" 이름표 개수 = 놓일 자리
    let n = 0;
    for (const id of ids) {
      if (id === dragId) continue;
      const r = refs.current.get(id)?.getBoundingClientRect();
      if (!r) continue;
      const before = r.bottom < y || (y >= r.top && y <= r.bottom && r.left + r.width / 2 < x);
      if (before) n++;
    }
    return n;
  };

  const begin = (id: string, x: number, y: number, type: 'mouse' | 'touch') => {
    let active = false;
    let timer: number | null = null;
    let ids = live.current.chips.map((c) => c.id);
    const last = { x, y };
    const activate = () => {
      if (active) return;
      active = true;
      suppress.current = true;
      navigator.vibrate?.(10);
      setGhost({ x: last.x, y: last.y, id });
      setOrder(ids);
    };
    const move = () => {
      if (!active) return;
      const at = indexFor(last.x, last.y, id, ids);
      const rest = ids.filter((i) => i !== id);
      rest.splice(at, 0, id);
      if (rest.join() !== ids.join()) {
        ids = rest;
        setOrder(rest);
      }
      setGhost({ x: last.x, y: last.y, id });
    };
    const finish = () => {
      detach();
      if (timer) window.clearTimeout(timer);
      if (active) {
        const changed = ids.join() !== live.current.chips.map((c) => c.id).join();
        setGhost(null);
        setOrder(null);
        window.setTimeout(() => (suppress.current = false), 0);
        if (changed) live.current.onReorder(ids);
      }
    };
    const abort = () => {
      detach();
      if (timer) window.clearTimeout(timer);
      setGhost(null);
      setOrder(null);
    };
    const pm = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      last.x = e.clientX;
      last.y = e.clientY;
      if (!active && Math.hypot(last.x - x, last.y - y) > 5) activate();
      move();
    };
    const pu = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') finish();
    };
    const tm = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      last.x = t.clientX;
      last.y = t.clientY;
      const step = touchStep({ active, immediate: false, moved: Math.hypot(last.x - x, last.y - y), waited: timer === null });
      if (step === 'abort') return abort();
      if (active) {
        if (e.cancelable) e.preventDefault();
        move();
      }
    };
    const te = () => finish();
    const detach = () => {
      window.removeEventListener('pointermove', pm);
      window.removeEventListener('pointerup', pu);
      document.removeEventListener('touchmove', tm);
      document.removeEventListener('touchend', te);
      document.removeEventListener('touchcancel', abort);
    };
    if (type === 'mouse') {
      window.addEventListener('pointermove', pm);
      window.addEventListener('pointerup', pu);
    } else {
      timer = window.setTimeout(() => {
        timer = null;
        if (Math.hypot(last.x - x, last.y - y) <= TOUCH_SLOP) activate();
        else abort();
      }, TOUCH_HOLD_MS);
      document.addEventListener('touchmove', tm, { passive: false });
      document.addEventListener('touchend', te);
      document.addEventListener('touchcancel', abort);
    }
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || editId !== null) return;
      const chip = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-chip]');
      if (!chip) return;
      const t = e.touches[0];
      begin(chip.dataset.chip!, t.clientX, t.clientY, 'touch');
    };
    el.addEventListener('touchstart', onStart, { passive: false });
    return () => el.removeEventListener('touchstart', onStart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  const dragged = ghost ? chips.find((c) => c.id === ghost.id) : null;

  return (
    <div
      ref={wrap}
      className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-ctl border-2 border-pri bg-surface p-1.5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFocusInput();
      }}
      onClickCapture={(e) => {
        if (suppress.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      {shown.map((c) =>
        editId === c.id ? (
          <textarea
            key={c.id}
            autoFocus
            rows={1}
            value={draft}
            aria-label={`${c.text} 고치기`}
            ref={(el) => {
              // 글이 길면 여러 줄로 자라서 앞 글자까지 전부 보이게
              if (el) {
                el.style.height = 'auto';
                el.style.height = `${el.scrollHeight}px`;
              }
            }}
            onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
            onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                commit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                endEdit();
              }
            }}
            className="block min-h-9 w-full basis-full resize-none overflow-hidden rounded-[18px] border-2 border-pri bg-white px-3 py-1.5 text-[14px] leading-[1.35] font-bold outline-none"
            style={{ outline: 'none' }}
          />
        ) : (
          <span
            key={c.id}
            data-chip={c.id}
            ref={(el) => {
              if (el) refs.current.set(c.id, el);
              else refs.current.delete(c.id);
            }}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button === 0 && !(e.target as HTMLElement).closest('[data-x]')) begin(c.id, e.clientX, e.clientY, 'mouse');
            }}
            className="inline-flex max-w-full touch-auto items-center gap-1 rounded-full bg-pri-soft py-0.5 pr-0.5 pl-1 text-[14px] font-bold text-pri select-none"
            style={{ opacity: ghost?.id === c.id ? 0.35 : 1 }}
          >
            <button type="button" onClick={() => startEdit(c)} className="min-w-0 rounded-full px-1.5 py-1 text-left break-words">
              {c.text}
            </button>
            <button
              type="button"
              data-x
              aria-label={`${c.text} 빼기`}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(c.id, c.text);
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[16px] hover:bg-white/60"
            >
              ×
            </button>
          </span>
        ),
      )}
      {children}
      {ghost && dragged && (
        <span className="pointer-events-none fixed z-50 rounded-full bg-pri px-3 py-1.5 text-[14px] font-bold text-white shadow-lg" style={{ left: ghost.x - 20, top: ghost.y - 34 }}>
          {dragged.text}
        </span>
      )}
    </div>
  );
}
