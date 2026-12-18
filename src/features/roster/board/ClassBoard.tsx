// 반편성 연습판·실제 시간표가 같이 쓰는 주간 격자(PROMPTS_26 T4). 월~금 × 시각, 반 칸은 시작 시각 위치에 10분 단위로.
// - 반 칸 모양(머리줄 "5:40 4/4", 이름 한 줄 한 명, 학년 색)은 ClassBlock 하나
// - 가로선: 정시 #E6E9EE · 30분 #F0F2F5, 반 칸 뒤에(P9·T3)
// - 끌어서 옮기기(P4): PC는 마우스로 바로, 폰은 0.25초 길게 눌러 띄운 뒤. 놓일 자리 미리보기, 위·아래 끝 자동 스크롤
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { TONE_EDGE, TONE_HEAD, gradeTone } from '../../../components/ClassChip.tsx';
import { NameParts } from '../../../components/NameParts.tsx';
import { CLASS_MINUTES, fromMinutes, shortTime, toMinutes } from '../../../engine/classTime.ts';
import type { Weekday } from '../../../engine/types.ts';
import { CAPACITY, CLASS_WEEKDAYS, WEEKDAY_NAMES, classHeaderParts, layoutDayBlocks } from '../rosterModel.ts';
import { COUNT_LINE_PX, countClashes, notesExtraPx, splitName } from '../nameParts.ts';
import { TOUCH_HOLD_MS, TOUCH_SLOP, touchStep } from './boardModel.ts';

/** 1분의 높이(px). CSS 변수 --u와 같은 값 */
export const UNIT_PX = 1.8;
const px = (minutes: number) => `calc(${minutes} * var(--u))`;

export interface BoardName {
  key: string;
  text: string;
  /** 앞으로 들어올 아이(흐리게 "+이름") */
  upcoming?: boolean;
  /** 확인 필요 표시(갈색) */
  review?: boolean;
}

export interface BoardClass {
  id: string;
  weekday: Weekday;
  startTime: string;
  minutes: number;
  gradeCode: number | null;
  count: number;
  names: BoardName[];
}

type Range = { start: number; end: number };

/** 반 칸 하나. 칸 어디를 눌러도 onClick, 이름은 onName(칸 클릭은 따로 일어나지 않는다) */
export function ClassBlock({
  cls,
  selected,
  onClick,
  onName,
  label,
}: {
  cls: BoardClass;
  selected?: boolean;
  onClick?: () => void;
  onName?: (n: BoardName) => void;
  label?: string;
}) {
  const tone = gradeTone(cls.gradeCode);
  const head = classHeaderParts(cls, cls.count, cls.minutes, cls.gradeCode);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={label ?? `${shortTime(cls.startTime)} 반`}
      aria-pressed={selected}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) onClick?.();
      }}
      className={`relative h-full min-w-0 cursor-pointer overflow-hidden rounded-[7px] border bg-surface ${TONE_EDGE[tone]}`}
      style={selected ? { boxShadow: '0 0 0 2px rgba(31,58,138,.55), 0 4px 14px rgba(31,58,138,.18)' } : undefined}
    >
      <div className={`flex min-h-[18px] w-full items-center gap-[3px] whitespace-nowrap px-1 py-px text-[11px] ${TONE_HEAD[tone]}`}>
        <span className="font-extrabold">{head.time}</span>
        {head.grade && <span className="font-bold text-[#4A505C]">{head.grade}</span>}
      </div>
      <ul className="px-1 py-px">
        {cls.names.map((n) => {
          const hasNote = !n.upcoming && !!splitName(n.text).note;
          return (
            <li key={n.key}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onName?.(n);
                }}
                className={`block w-full text-left leading-4 tracking-[-0.5px] hover:bg-hover ${hasNote ? 'min-h-4' : 'h-4 overflow-hidden whitespace-nowrap'} ${n.upcoming ? 'truncate text-[12px] text-ink2 italic' : ''}`}
              >
                {n.upcoming ? `+${n.text.split(/\s+/)[0]}` : <NameParts name={n.text} size={13} subSize={11} className={n.review ? 'text-[#7A4A00]' : ''} />}
              </button>
            </li>
          );
        })}
      </ul>
      {/* 맨 아래 한 줄: 왼쪽 "90분"(50분이 아닐 때), 오른쪽 인원. 둘이 한 줄이라 겹치지 않는다 */}
      <div className="pointer-events-none absolute right-1 bottom-0.5 left-1 flex items-center justify-between gap-1 leading-[13px]">
        {head.long ? <span className="min-w-0 truncate text-[10px] font-extrabold text-dev-ink">{head.long}</span> : <span />}
        <span data-count className={`shrink-0 text-[11px] ${cls.count > CAPACITY ? 'font-extrabold text-danger' : 'text-[#6B7280]'}`}>
          {head.count}
        </span>
      </div>
    </div>
  );
}

interface DragState {
  id: string;
  pointerId: number;
  type: string;
  startX: number;
  startY: number;
  grabDy: number;
  w: number;
  h: number;
  active: boolean;
  timer: number | null;
}

interface Hover {
  weekday: Weekday;
  startMin: number;
  /** 놓일 수 있는 최종 시작(분). null이면 자리 없음 */
  fixed: number | null;
}

export function ClassBoard({
  classes,
  range,
  todayWd,
  selectedId,
  freeSlots,
  onClassClick,
  onName,
  onEmpty,
  onDrop,
  resolveDrop,
  labelOf,
  footer,
}: {
  classes: BoardClass[];
  range: Range;
  /** 오늘 요일(강조). 없으면 -1 */
  todayWd: number;
  selectedId?: string | null;
  /** 빈 기본 시간 버튼(실제 시간표) */
  freeSlots?: (weekday: Weekday) => string[];
  onClassClick: (id: string) => void;
  onName: (classId: string, n: BoardName) => void;
  /** 빈 곳 누름: 그 요일·시각(분, 10분 내림) */
  onEmpty: (weekday: Weekday, startMin: number) => void;
  /** 끌어 놓음. 없으면 끌기 꺼짐 */
  onDrop?: (id: string, weekday: Weekday, startMin: number) => void;
  /** 놓일 자리 미리 계산(겹침 처리). 없으면 놓은 자리 그대로 */
  resolveDrop?: (id: string, weekday: Weekday, startMin: number) => number | null;
  labelOf?: (c: BoardClass) => string;
  footer?: ReactNode;
}) {
  const colRefs = useRef<Partial<Record<number, HTMLDivElement | null>>>({});
  const drag = useRef<DragState | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; w: number; h: number; id: string } | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const suppressClick = useRef(false);
  const live = useRef({ onDrop, resolveDrop, range, classes, selectedId });
  live.current = { onDrop, resolveDrop, range, classes, selectedId };

  const hours: number[] = [];
  for (let m = Math.ceil(range.start / 60) * 60; m < range.end; m += 60) hours.push(m);

  const locate = (x: number, y: number, d: DragState): Hover | null => {
    let wd: Weekday | null = null;
    let best = Infinity;
    for (const w of CLASS_WEEKDAYS) {
      const el = colRefs.current[w];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const dist = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (dist < best) {
        best = dist;
        wd = w;
      }
    }
    if (wd === null) return null;
    const r = colRefs.current[wd]!.getBoundingClientRect();
    const top = y - d.grabDy;
    const raw = live.current.range.start + (top - r.top) / UNIT_PX;
    const startMin = Math.max(0, Math.round(raw / 10) * 10);
    const fixed = live.current.resolveDrop ? live.current.resolveDrop(d.id, wd, startMin) : startMin;
    return { weekday: wd, startMin, fixed };
  };

  const update = () => {
    const d = drag.current;
    if (!d?.active) return;
    const { x, y } = last.current;
    setGhost({ x: x - d.w / 2, y: y - d.grabDy, w: d.w, h: d.h, id: d.id });
    setHover(locate(x, y, d));
  };

  const cleanup = () => {
    const d = drag.current;
    if (d?.timer) window.clearTimeout(d.timer);
    drag.current = null;
    setGhost(null);
    setHover(null);
    document.body.style.userSelect = '';
  };

  // 끄는 동안: 위·아래 끝 가까이 가면 화면 자동 스크롤
  useEffect(() => {
    if (!ghost) return;
    let raf = 0;
    const tick = () => {
      const y = last.current.y;
      const h = window.innerHeight;
      if (y < 90) window.scrollBy(0, -(90 - y) / 5 - 2);
      else if (y > h - 130) window.scrollBy(0, (y - (h - 130)) / 5 + 2);
      update();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost !== null]);

  useEffect(() => () => cleanup(), []);

  // 끌기 시작(마우스: 조금 움직이면 / 폰: 누른 채 0.25초 가만히 있으면, 선택된 반은 바로).
  // 폰은 pointer 이벤트가 아니라 touch 이벤트를 {passive:false}로 걸어야 끌기 시작 뒤 스크롤을 막을 수 있다(B1).
  const beginDrag = (id: string, x: number, y: number, el: HTMLElement, type: 'mouse' | 'touch', pointerId: number, immediate: boolean) => {
    if (drag.current) return;
    const rect = el.getBoundingClientRect();
    const d: DragState = { id, pointerId, type, startX: x, startY: y, grabDy: y - rect.top, w: rect.width, h: rect.height, active: false, timer: null };
    last.current = { x, y };
    drag.current = d;

    const activate = () => {
      if (d.active) return;
      d.active = true;
      suppressClick.current = true;
      document.body.style.userSelect = 'none';
      navigator.vibrate?.(10);
      update();
    };
    const detach = () => {
      window.removeEventListener('pointermove', onMouseMove);
      window.removeEventListener('pointerup', onMouseUp);
      touchCtl.current = null;
    };
    const finish = (px: number, py: number) => {
      const was = d.active;
      const h = was ? locate(px, py, d) : null;
      detach();
      cleanup();
      if (was) {
        window.setTimeout(() => (suppressClick.current = false), 0);
        if (h) live.current.onDrop?.(id, h.weekday, h.startMin);
      }
    };
    const abort = () => {
      detach();
      cleanup();
    };

    const onMouseMove = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') return;
      last.current = { x: ev.clientX, y: ev.clientY };
      if (!d.active) {
        if (Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) > 5) activate();
        return;
      }
      update();
    };
    const onMouseUp = (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse') finish(ev.clientX, ev.clientY);
    };
    const onTouchMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      if (!t) return;
      last.current = { x: t.clientX, y: t.clientY };
      const step = touchStep({ active: d.active, immediate, moved: Math.hypot(t.clientX - d.startX, t.clientY - d.startY), waited: d.timer === null });
      if (step === 'abort') return abort(); // 기다리기 전에 움직임 → 끌기 포기, 화면은 그대로 스크롤
      if (step === 'start') activate();
      if (d.active) {
        if (ev.cancelable) ev.preventDefault(); // 끌기 시작 뒤에는 스크롤을 막는다
        update();
      }
    };
    const onTouchEnd = (ev: TouchEvent) => {
      const t = ev.changedTouches[0];
      finish(t?.clientX ?? last.current.x, t?.clientY ?? last.current.y);
    };
    const onTouchCancel = () => abort();

    if (type === 'mouse') {
      window.addEventListener('pointermove', onMouseMove);
      window.addEventListener('pointerup', onMouseUp);
    } else {
      if (!immediate) {
        d.timer = window.setTimeout(() => {
          d.timer = null;
          // 0.25초 동안 거의 안 움직였으면 끌기 시작(떠오름 + 진동)
          if (drag.current === d && Math.hypot(last.current.x - d.startX, last.current.y - d.startY) <= TOUCH_SLOP) activate();
          else if (drag.current === d && !d.active) abort();
        }, TOUCH_HOLD_MS);
      }
      // touchmove 처리기는 마운트 때 미리 걸어 둔 것(아래 useEffect)을 쓴다. 터치 도중에 새로 단 처리기는
      // 크롬이 스크롤 여부를 정할 때 반영되지 않을 수 있어, 스크롤이 끌기를 가로채(touchcancel) 끌기가 풀렸다.
      touchCtl.current = { move: onTouchMove, end: onTouchEnd, cancel: onTouchCancel };
    }
  };

  // 폰 끌기용 touchmove/touchend/touchcancel: 보드에 항상 걸어 두고(passive:false), 지금 끌기 중인 것에게 넘긴다
  const touchCtl = useRef<{ move: (ev: TouchEvent) => void; end: (ev: TouchEvent) => void; cancel: () => void } | null>(null);

  const startMouse = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (!onDrop || e.pointerType !== 'mouse' || e.button > 0) return;
    beginDrag(id, e.clientX, e.clientY, e.currentTarget, 'mouse', e.pointerId, false);
  };

  // 폰: 반 칸 위의 touchstart를 root에서 비수동(passive:false)으로 받는다
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !onDrop) return;
    const onStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 1) return;
      const el = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-class]');
      if (!el) return;
      const t = ev.touches[0];
      beginDrag(el.dataset.class!, t.clientX, t.clientY, el, 'touch', -1, el.dataset.class === live.current.selectedId);
    };
    const onMove = (ev: TouchEvent) => touchCtl.current?.move(ev);
    const onEnd = (ev: TouchEvent) => touchCtl.current?.end(ev);
    const onCancel = () => touchCtl.current?.cancel();
    root.addEventListener('touchstart', onStart, { passive: false });
    root.addEventListener('touchmove', onMove, { passive: false });
    root.addEventListener('touchend', onEnd);
    root.addEventListener('touchcancel', onCancel);
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onCancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!onDrop]);

  const dragged = ghost ? classes.find((c) => c.id === ghost.id) : null;

  return (
    <div
      ref={rootRef}
      className="-mx-2 [--u:1.8px]"
      onClickCapture={(e) => {
        if (suppressClick.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
      onContextMenu={(e) => {
        if (drag.current) e.preventDefault();
      }}
    >
      <div className="flex gap-0.5">
        <div className="w-4 shrink-0" />
        {CLASS_WEEKDAYS.map((wd) => (
          <div key={wd} className="flex min-w-0 flex-1 justify-center py-0.5">
            <span className={`border-b-2 px-1 text-[12.5px] leading-[18px] ${wd === todayWd ? 'border-pri font-extrabold text-pri' : 'border-transparent font-bold text-ink2'}`}>{WEEKDAY_NAMES[wd]}</span>
          </div>
        ))}
      </div>
      <div className="mt-0.5 flex gap-0.5">
        <div className="relative w-4 shrink-0" style={{ height: px(range.end - range.start) }}>
          {hours.map((m) => (
            <span key={m} className="absolute right-0.5 -translate-y-1/2 text-[10.5px] leading-none text-ink3" style={{ top: px(m - range.start) }}>
              {m / 60 > 12 ? m / 60 - 12 : m / 60}
            </span>
          ))}
        </div>
        {CLASS_WEEKDAYS.map((wd) => (
          <DayColumn
            key={wd}
            weekday={wd}
            classes={classes.filter((c) => c.weekday === wd)}
            range={range}
            selectedId={selectedId ?? null}
            freeSlots={freeSlots?.(wd) ?? []}
            colRef={(el) => (colRefs.current[wd] = el)}
            hover={hover && hover.weekday === wd ? hover : null}
            draggingId={ghost?.id ?? null}
            dragMinutes={dragged?.minutes ?? CLASS_MINUTES}
            draggable={!!onDrop}
            onPointerDown={startMouse}
            onClassClick={onClassClick}
            onName={onName}
            onEmpty={onEmpty}
            labelOf={labelOf}
          />
        ))}
      </div>
      {footer}
      {ghost && dragged && (
        <div className="pointer-events-none fixed z-50 opacity-90" style={{ left: ghost.x, top: ghost.y, width: ghost.w, height: ghost.h }}>
          <div className="h-full rotate-1 rounded-[7px]" style={{ boxShadow: '0 8px 22px rgba(31,58,138,.28)' }}>
            <ClassBlock cls={dragged} selected />
          </div>
        </div>
      )}
    </div>
  );
}

function DayColumn({
  weekday,
  classes,
  range,
  selectedId,
  freeSlots,
  colRef,
  hover,
  draggingId,
  dragMinutes,
  draggable,
  onPointerDown,
  onClassClick,
  onName,
  onEmpty,
  labelOf,
}: {
  weekday: Weekday;
  classes: BoardClass[];
  range: Range;
  selectedId: string | null;
  freeSlots: string[];
  colRef: (el: HTMLDivElement | null) => void;
  hover: Hover | null;
  draggingId: string | null;
  dragMinutes: number;
  draggable: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>, id: string) => void;
  onClassClick: (id: string) => void;
  onName: (classId: string, n: BoardName) => void;
  onEmpty: (weekday: Weekday, startMin: number) => void;
  labelOf?: (c: BoardClass) => string;
}) {
  const sorted = [...classes].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
  const lay = layoutDayBlocks(
    sorted.map((c) => ({ startMin: toMinutes(c.startTime), minutes: c.minutes, rows: c.names.length, hasLongLabel: c.minutes !== CLASS_MINUTES, extraPx: notesExtraPx(c.names.filter((n) => !n.upcoming).map((n) => n.text)) + (c.minutes === CLASS_MINUTES && countClashes(c.names) ? COUNT_LINE_PX : 0) })),
    range.start,
    UNIT_PX,
  );
  const colHeight = Math.max((range.end - range.start) * UNIT_PX, lay.bottom);
  const lines: { m: number; hour: boolean }[] = [];
  for (let m = Math.ceil(range.start / 30) * 30; m < range.end; m += 30) lines.push({ m, hour: m % 60 === 0 });

  const onBackground = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const m = range.start + Math.floor(y / UNIT_PX / 10) * 10;
    onEmpty(weekday, Math.min(m, range.end - CLASS_MINUTES));
  };

  return (
    <div ref={colRef} data-col={weekday} className="relative min-w-0 flex-1 rounded-md border border-line2 bg-surface" style={{ height: colHeight }} onClick={onBackground}>
      {lines.map((l) => (
        <div key={l.m} aria-hidden className="pointer-events-none absolute inset-x-0 h-px" style={{ top: px(l.m - range.start), background: l.hour ? '#E6E9EE' : '#F0F2F5' }} />
      ))}
      {freeSlots
        .filter((t) => toMinutes(t) >= range.start && toMinutes(t) + CLASS_MINUTES <= range.end)
        .map((t) => (
          <button
            key={t}
            type="button"
            aria-label={`${WEEKDAY_NAMES[weekday]} ${t.replace(/^0/, '')} 반 추가`}
            onClick={() => onEmpty(weekday, toMinutes(t))}
            className="absolute inset-x-0 rounded-md hover:bg-hover"
            style={{ top: px(toMinutes(t) - range.start), height: px(CLASS_MINUTES) }}
          />
        ))}
      {sorted.map((c, k) => (
        <div
          key={c.id}
          data-class={c.id}
          className="absolute inset-x-0 px-px"
          style={{ top: lay.places[k].top, height: lay.places[k].height, opacity: draggingId === c.id ? 0.35 : 1, touchAction: selectedId === c.id ? 'none' : 'auto', WebkitTouchCallout: 'none', userSelect: 'none' }}
          onPointerDown={draggable ? (e) => onPointerDown(e, c.id) : undefined}
        >
          <ClassBlock
            cls={c}
            selected={selectedId === c.id}
            onClick={() => onClassClick(c.id)}
            onName={(n) => onName(c.id, n)}
            label={labelOf?.(c)}
          />
        </div>
      ))}
      {hover && draggingId && (
        <div
          className="pointer-events-none absolute inset-x-0 z-10 px-px"
          style={{ top: px((hover.fixed ?? hover.startMin) - range.start), height: px(dragMinutes) }}
        >
          <div className={`flex h-full items-start justify-center rounded-[7px] border-2 border-solid pt-1 text-[11px] font-extrabold ${hover.fixed === null ? 'border-danger bg-danger/10 text-danger' : 'border-pri bg-pri/10 text-pri'}`}>
            {hover.fixed === null ? '자리 없음' : `${WEEKDAY_NAMES[weekday]} ${shortTime(fromMinutes(hover.fixed))}`}
          </div>
        </div>
      )}
    </div>
  );
}
