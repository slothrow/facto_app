// 하린이 시간표 격자(SPEC_harin 3·7·23장). 열 = 요일, 행 = 10분. 파스텔 둥근 블록 + 회색 빗금 이동 블록.
// 편집할 때: 블록 = 끌기(block:id), 선택한 블록 아래 손잡이 = 길이 조절(resize:id), 10분 칸 = 놓는 곳(cell:요일|HH:MM).
// DndContext 안에서만 쓴다(편성 시뮬레이터 SimGrid와 같은 방식).
// 11단계: elastic이면(폰 주간) 이미지와 같은 BlockContent로 글자를 전부 보이고, 모자란 높이는 그 시간 구간을 늘려서 채운다(growLayout).
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from 'react';
import { fromMinutes, shortTime, toMinutes } from '../../engine/classTime.ts';
import { growLayout, isShortBlock, itemsOverBlock, itemsSummary, type BlockLook, type GrowLayout, type TravelBlock } from '../../engine/harin/index.ts';
import type { KidBlockItemRow, KidBlockRow } from '../../storage/rosterTypes.ts';
import { BlockContent, blockBoxStyle } from './BlockContent.tsx';
import { WEEKDAY_LABEL } from './harinModel.ts';

export interface GridBlock {
  block: KidBlockRow;
  look: BlockLook;
  /** 블록 안 할 일(SPEC_harin 18장) */
  items?: KidBlockItemRow[];
  /** 체크한 할 일 id(숙제와 연결된 것의 체크 기록 → 취소선) */
  doneItemIds?: Set<string>;
  /** 할 일 id → 그날 숙제 메모(이름 옆에 작게) */
  itemNotes?: Map<string, string>;
}

/** 폰 주간(늘임표) 블록 글자 크기(px). 이미지와 같은 BlockContent를 이 크기로 쓴다 */
export const PHONE_FONT = 11;
/** 폰 주간 블록 상자 크기 배율(이미지 상자의 40%) */
const PHONE_BOX_SCALE = 0.4;

/** 블록 안에 할 일을 줄마다 보여 줄 수 있는 줄 수(제목·시간·장소 줄을 뺀 나머지). 모자라면 요약 한 줄 */
export function itemLinesFit(blockPx: number, hasPlace: boolean): number {
  const header = 16 + 14 + (hasPlace ? 14 : 0) + 8;
  return Math.floor((blockPx - header) / 14);
}

export interface GridPreview {
  weekday: number;
  startTime: string;
  endTime: string;
  ok: boolean;
}

/** 이동 블록 빗금 */
export const TRAVEL_STYLE: CSSProperties = {
  backgroundColor: '#f5f5f4',
  backgroundImage: 'repeating-linear-gradient(135deg, #e7e5e4 0 6px, #f5f5f4 6px 12px)',
};

type YOf = (minute: number) => number;

export function HarinGrid({
  days,
  range,
  blocks,
  travel,
  travelEmoji,
  editable = false,
  selectedId = null,
  draggingId = null,
  preview = null,
  onCell,
  onBlock,
  onTravel,
  pxPerMin = 2,
  compact = false,
  elastic = false,
  layoutRef,
  dayHeader,
}: {
  days: number[];
  range: { start: number; end: number };
  blocks: GridBlock[];
  travel: TravelBlock[];
  travelEmoji: string;
  editable?: boolean;
  selectedId?: string | null;
  draggingId?: string | null;
  preview?: GridPreview | null;
  onCell?: (weekday: number, start: string) => void;
  onBlock?: (id: string) => void;
  onTravel?: (t: TravelBlock) => void;
  /** 1분당 높이(px). 늘임표(elastic)일 때는 글자가 충분한 구간의 기본 높이 */
  pxPerMin?: number;
  /** 폰 세로 주간: 좁은 칸용 */
  compact?: boolean;
  /** 폰 주간: 이미지와 같은 블록 내용 + 글자 높이만큼 시간 구간 늘리기 */
  elastic?: boolean;
  /** 늘임표를 바깥에서 쓸 수 있게(길이 조절 끌기) */
  layoutRef?: MutableRefObject<GrowLayout | null>;
  /** 요일 머리글 아래에 붙일 것(숙제 개수 배지 등) */
  dayHeader?: (weekday: number) => ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [colW, setColW] = useState(0);
  const [needs, setNeeds] = useState<Record<string, number>>({});

  // 요일 칸의 실제 폭(글자가 몇 줄이 되는지는 폭이 정한다)
  useLayoutEffect(() => {
    if (!elastic) return;
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      const col = root.querySelector<HTMLElement>('[data-harin-day]');
      if (col) setColW(col.getBoundingClientRect().width);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(root);
    return () => ro.disconnect();
  }, [elastic, days.length]);

  const blockInset = compact ? 4 : 8;
  const measureSig = useMemo(
    () =>
      JSON.stringify([
        colW,
        blocks.map((g) => [g.block.id, g.block.startTime, g.block.endTime, g.look.name, g.look.emoji, g.look.place, (g.items ?? []).map((i) => [i.id, i.title, i.minutes, g.itemNotes?.get(i.id) ?? ''])]),
      ]),
    [colW, blocks],
  );
  // 글자가 필요한 높이 측정(보이지 않는 복사본). 글꼴이 늦게 불러와져도 다시 잰다
  useLayoutEffect(() => {
    if (!elastic || colW <= 0) return;
    const measure = () => {
      const root = measureRef.current;
      if (!root) return;
      const next: Record<string, number> = {};
      root.querySelectorAll<HTMLElement>('[data-m]').forEach((el) => {
        next[el.dataset.m!] = el.offsetHeight;
      });
      setNeeds((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    measure();
    void document.fonts?.ready.then(measure);
  }, [elastic, colW, measureSig]);

  const layout = useMemo<GrowLayout | null>(() => {
    if (!elastic || colW <= 0) return null;
    return growLayout({
      start: range.start,
      end: range.end,
      unit: pxPerMin,
      blocks: blocks.map((g) => ({ id: g.block.id, start: toMinutes(g.block.startTime), end: toMinutes(g.block.endTime), need: needs[g.block.id] ?? 0 })),
    });
  }, [elastic, colW, range.start, range.end, pxPerMin, blocks, needs]);
  if (layoutRef) layoutRef.current = layout;

  const y: YOf = layout ? layout.yOf : (m) => (m - range.start) * pxPerMin;
  const height = y(range.end);

  const slots: number[] = [];
  for (let m = range.start; m < range.end; m += 10) slots.push(m);
  const labels = slots.filter((m) => m % 30 === 0);
  const labelW = compact ? 'w-7' : 'w-9';

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      {days.length > 1 && (
        <div className={`flex ${compact ? 'gap-1' : 'gap-1.5'}`}>
          <div className={`${labelW} shrink-0`} />
          {days.map((wd) => (
            <div key={wd} className="min-w-0 flex-1 pb-1 text-center font-jua text-rose-500">
              <div className={compact ? 'text-base' : 'text-lg'}>{WEEKDAY_LABEL[wd]}</div>
              {dayHeader?.(wd)}
            </div>
          ))}
        </div>
      )}
      <div className={`flex ${compact ? 'gap-1' : 'gap-1.5'}`}>
        {/* 시각 눈금 */}
        <div className={`relative ${labelW} shrink-0`} style={{ height }}>
          {labels.map((m) => (
            <span
              key={m}
              className={`absolute right-0.5 -translate-y-1/2 font-jua leading-none ${m % 60 === 0 ? (compact ? 'text-xs' : 'text-sm') + ' text-stone-600' : compact ? 'hidden' : 'text-[11px] text-stone-400'}`}
              style={{ top: y(m) }}
            >
              {shortTime(fromMinutes(m))}
            </span>
          ))}
        </div>
        {days.map((wd) => (
          <div key={wd} data-harin-day={wd} className="relative min-w-0 flex-1 rounded-2xl bg-white/70 shadow-[inset_0_0_0_1px_#fde4ec]" style={{ height }}>
            {slots.map((m) => (
              <Cell
                key={m}
                weekday={wd}
                start={fromMinutes(m)}
                top={y(m)}
                h={y(m + 10) - y(m)}
                line={m % 60 === 0 ? 'hour' : m % 30 === 0 ? 'half' : null}
                compact={compact}
                selecting={editable && selectedId !== null}
                onTap={onCell}
              />
            ))}

            {preview && preview.weekday === wd && (
              <div
                className={`pointer-events-none absolute inset-x-1 z-30 rounded-2xl border-[3px] border-dashed ${preview.ok ? 'border-emerald-500 bg-emerald-200/40' : 'border-stone-500 bg-stone-300/50'}`}
                style={{ top: y(toMinutes(preview.startTime)), height: y(toMinutes(preview.endTime)) - y(toMinutes(preview.startTime)) }}
              />
            )}

            {travel
              .filter((t) => t.weekday === wd)
              .map((t) => (
                <TravelView key={`${t.ownerId}-${t.side}`} t={t} range={range} y={y} emoji={travelEmoji} onTap={onTravel} compact={compact} />
              ))}

            {blocks
              .filter((g) => g.block.weekday === wd)
              .map((g) => (
                <BlockView
                  key={g.block.id}
                  g={g}
                  y={y}
                  editable={editable}
                  selected={selectedId === g.block.id}
                  dim={selectedId !== null && selectedId !== g.block.id}
                  dragging={draggingId === g.block.id}
                  onTap={onBlock}
                  compact={compact}
                  elastic={elastic}
                />
              ))}
          </div>
        ))}
      </div>

      {/* 측정용(보이지 않음): 블록마다 글자가 필요한 높이 */}
      {elastic && colW > 0 && (
        <div ref={measureRef} aria-hidden style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', pointerEvents: 'none', width: colW }} className="font-jua">
          {blocks.map((g) => (
            <div key={g.block.id} data-m={g.block.id} style={{ width: colW - blockInset, ...blockBoxStyle(g.look.color, PHONE_BOX_SCALE) }}>
              <BlockContent g={g} f={PHONE_FONT} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BlockView({
  g,
  y,
  editable,
  selected,
  dim,
  dragging,
  onTap,
  compact,
  elastic,
}: {
  g: GridBlock;
  y: YOf;
  editable: boolean;
  selected: boolean;
  dim: boolean;
  dragging: boolean;
  onTap?: (id: string) => void;
  compact: boolean;
  elastic: boolean;
}) {
  const { block: b, look } = g;
  const items = g.items ?? [];
  const s = toMinutes(b.startTime);
  const e = toMinutes(b.endTime);
  const minutes = e - s;
  const top = y(s);
  const blockPx = y(e) - top;
  const over = items.length > 0 && itemsOverBlock(items, b);
  const drag = useDraggable({ id: `block:${b.id}`, disabled: !editable });
  const t = drag.transform;
  const short = !elastic && (compact || isShortBlock(minutes));
  return (
    <div
      className={`absolute ${compact ? 'inset-x-0.5' : 'inset-x-1'} ${dragging ? 'z-50' : selected ? 'z-20' : 'z-10'}`}
      style={{ top, height: blockPx, transform: t ? `translate3d(${t.x}px, ${t.y}px, 0)` : undefined }}
    >
      <button
        ref={drag.setNodeRef}
        type="button"
        data-harin-block={b.id}
        onClick={() => onTap?.(b.id)}
        {...drag.listeners}
        {...drag.attributes}
        className={`block h-full w-full select-none [-webkit-touch-callout:none] overflow-hidden text-left font-jua text-stone-800 ${
          elastic ? '' : `flex flex-col ${compact ? 'rounded-lg border px-0.5' : 'rounded-2xl border-2 px-1.5'} border-white shadow-[0_2px_6px_rgba(120,80,100,0.18)] ${short ? 'justify-center' : 'justify-start py-1'}`
        } ${selected ? 'ring-4 ring-rose-400' : ''} ${dim ? 'opacity-75' : ''} ${dragging ? 'opacity-90 shadow-2xl' : ''}`}
        style={elastic ? blockBoxStyle(look.color, PHONE_BOX_SCALE) : { backgroundColor: look.color }}
      >
        {over && <span title="할 일 시간이 일정보다 길어요" aria-label="할 일 시간이 일정보다 길어요" className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500" />}
        {elastic ? (
          <BlockContent g={g} f={PHONE_FONT} />
        ) : compact ? (
          <>
            <span className="line-clamp-2 break-all text-[11px] leading-[13px]">
              {look.emoji}
              {look.name}
            </span>
            {items.length > 0 && blockPx >= 44 && <span className="mt-0.5 truncate text-[10px] leading-tight text-stone-600">{itemsSummary(items).replace('할 일 ', '할일').replace('개 · ', '·')}</span>}
          </>
        ) : short ? (
          <span className="truncate text-[13px] leading-tight md:text-sm">
            {look.emoji} {look.name} <span className="text-stone-600">{shortTime(b.startTime)}</span>
          </span>
        ) : (
          <>
            <span className="truncate text-[15px] leading-tight md:text-base">
              {look.emoji} {look.name}
            </span>
            <span className="truncate text-xs leading-tight text-stone-600 md:text-[13px]">
              {shortTime(b.startTime)}~{shortTime(b.endTime)}
            </span>
            {look.place && <span className="truncate text-xs leading-tight text-stone-500">📍{look.place}</span>}
            <BlockItems items={items} done={g.doneItemIds} notes={g.itemNotes} fit={itemLinesFit(blockPx, Boolean(look.place))} />
          </>
        )}
      </button>
      {editable && selected && <ResizeHandle id={b.id} />}
    </div>
  );
}

/** 블록 안 할 일: 줄마다 `제목 20분`(작게). 자리가 모자라면 "할 일 3개 · 70분" 요약 */
function BlockItems({ items, done, notes, fit }: { items: KidBlockItemRow[]; done?: Set<string>; notes?: Map<string, string>; fit: number }) {
  if (items.length === 0 || fit < 1) return null;
  if (items.length > fit) return <span className="truncate text-[11px] leading-[14px] font-semibold text-stone-600">{itemsSummary(items)}</span>;
  return (
    <ul className="min-w-0">
      {items.map((i) => (
        <li key={i.id} className={`flex min-w-0 items-baseline gap-1 text-[12px] leading-[14px] ${done?.has(i.id) ? 'text-stone-400 line-through' : 'text-stone-700'}`}>
          <span className="min-w-0 truncate">· {i.title}</span>
          {i.minutes ? <span className="shrink-0 text-[9px] text-stone-500">{i.minutes}분</span> : null}
          {notes?.get(i.id) ? <span className="shrink-0 text-[9px] text-sky-700">{notes.get(i.id)}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** 선택한 블록 아래 끝 손잡이: 위아래로 끌어 길이 조절 */
function ResizeHandle({ id }: { id: string }) {
  const drag = useDraggable({ id: `resize:${id}` });
  return (
    <button
      ref={drag.setNodeRef}
      type="button"
      aria-label="끌어서 길이 바꾸기"
      {...drag.listeners}
      {...drag.attributes}
      className="absolute inset-x-3 -bottom-3 z-30 flex h-6 touch-none items-center justify-center"
    >
      <span className="h-2.5 w-12 rounded-full border-2 border-white bg-rose-400 shadow" />
    </button>
  );
}

function TravelView({
  t,
  range,
  y,
  emoji,
  onTap,
  compact,
}: {
  t: TravelBlock;
  range: { start: number; end: number };
  y: YOf;
  emoji: string;
  onTap?: (t: TravelBlock) => void;
  compact: boolean;
}) {
  const s = Math.max(range.start, toMinutes(t.startTime));
  const e = Math.min(range.end, toMinutes(t.endTime));
  if (e <= s) return null;
  const warn = t.warnings.length > 0;
  return (
    <button
      type="button"
      onClick={() => onTap?.(t)}
      title={warn ? t.warnings.join(', ') : undefined}
      className={`absolute ${compact ? 'inset-x-1' : 'inset-x-3'} z-[5] flex items-center justify-center overflow-hidden rounded-xl font-jua text-[11px] leading-none text-stone-500 md:text-xs ${warn ? 'ring-2 ring-amber-400' : ''}`}
      style={{ ...TRAVEL_STYLE, top: y(s), height: y(e) - y(s) }}
    >
      <span className="truncate rounded-full bg-white/80 px-1.5">
        {warn && '⚠️'}
        {compact ? `${emoji}${t.minutes}` : `${emoji} ${t.minutes}분`}
      </span>
    </button>
  );
}

function Cell({
  weekday,
  start,
  top,
  h,
  line,
  compact,
  selecting,
  onTap,
}: {
  weekday: number;
  start: string;
  top: number;
  h: number;
  line: 'hour' | 'half' | null;
  compact: boolean;
  selecting: boolean;
  onTap?: (weekday: number, start: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `cell:${weekday}|${start}` });
  return (
    <button
      ref={setNodeRef}
      type="button"
      tabIndex={onTap ? 0 : -1}
      aria-label={`${WEEKDAY_LABEL[weekday]} ${shortTime(start)}`}
      onClick={() => onTap?.(weekday, start)}
      className={`absolute inset-x-0 ${line === 'hour' ? 'border-t border-rose-100' : line === 'half' ? (compact ? 'border-t border-dotted border-rose-100/80' : 'border-t border-dashed border-rose-50') : ''} ${
        selecting ? 'active:bg-rose-100' : 'active:bg-rose-50'
      } ${isOver ? 'bg-rose-50' : ''}`}
      style={{ top, height: h }}
    />
  );
}
