// 하린 시간표 격자(docs/harin/DESIGN.md, 시안 harin_redesign_v3). 열 = 요일(월~금), 시간 축은 항상 선형(1분 = 정해진 px).
// 편집: 블록 = 끌기(block:id), 선택한 블록 아래 손잡이 = 길이(resize:id), 10분 칸 = 놓는 곳(cell:요일|HH:MM). DndContext 안에서 쓴다.
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';
import { hourLabel, hourMarks, yOfMinute, type TravelBlock } from '../../engine/harin/index.ts';
import { BlockBox, blockSurface, type GridBlockBase } from './BlockBox.tsx';
import { HARIN_COLORS, TRAVEL_BG, type HarinScale } from './harinTheme.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';

export interface GridBlock extends GridBlockBase {
  weekday: number;
}

export interface GridPreview {
  weekday: number;
  startTime: string;
  endTime: string;
  ok: boolean;
}

export function HarinGrid({
  days,
  range,
  blocks,
  travel,
  scale,
  editable = false,
  selectedId = null,
  draggingId = null,
  preview = null,
  todayWeekday,
  onCell,
  onBlock,
  onTravel,
  header,
}: {
  days: number[];
  range: { start: number; end: number };
  blocks: GridBlock[];
  travel: TravelBlock[];
  scale: HarinScale;
  editable?: boolean;
  selectedId?: string | null;
  draggingId?: string | null;
  preview?: GridPreview | null;
  /** 오늘 요일(분홍으로 표시) */
  todayWeekday?: number;
  onCell?: (weekday: number, start: string) => void;
  onBlock?: (id: string) => void;
  onTravel?: (t: TravelBlock) => void;
  /** 요일 머리글 아래 요약(숙제 N분 / 빈 N분 …) */
  header?: (weekday: number) => ReactNode;
}) {
  const ppm = scale.ppm;
  const height = (range.end - range.start) * ppm;
  const y = (m: number) => yOfMinute(m, range.start, ppm);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [colW, setColW] = useState(0);
  useLayoutEffect(() => {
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
  }, [days.length]);

  const slots: number[] = [];
  for (let m = range.start; m < range.end; m += 10) slots.push(m);
  const hours = hourMarks(range.start, range.end);
  const pad = scale.size === 'phone' ? 3 : 5;

  return (
    <div ref={rootRef}>
      <div className="sticky top-0 z-30 pb-1.5" style={{ background: HARIN_COLORS.bg, display: 'flex', gap: scale.gap }}>
        <div style={{ width: scale.axisW, flexShrink: 0 }} />
        {days.map((wd) => (
          <div key={wd} className="min-w-0 flex-1 text-center" style={{ paddingTop: 2 }}>
            <div style={{ fontSize: scale.font.day, fontWeight: 800, color: wd === todayWeekday ? HARIN_COLORS.accent : HARIN_COLORS.ink }}>{WEEKDAY_LABEL[wd]}</div>
            {header?.(wd)}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: scale.gap }}>
        <div style={{ position: 'relative', width: scale.axisW, height, flexShrink: 0 }}>
          {hours.map((m) => (
            <span
              key={m}
              style={{ position: 'absolute', right: 4, top: y(m), transform: 'translateY(-50%)', fontSize: scale.font.axis, color: HARIN_COLORS.ink3, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}
            >
              {hourLabel(m)}
            </span>
          ))}
        </div>
        {days.map((wd) => (
          <div
            key={wd}
            data-harin-day={wd}
            className="min-w-0 flex-1"
            style={{ position: 'relative', height, background: HARIN_COLORS.surface, borderRadius: 12, border: `1px solid ${HARIN_COLORS.line}` }}
          >
            {hours.map((m) => (
              <div key={m} style={{ position: 'absolute', left: 0, right: 0, top: y(m), borderTop: `1px solid ${HARIN_COLORS.line2}` }} />
            ))}
            {slots.map((m) => (
              <Cell key={m} weekday={wd} start={fromMinutes(m)} top={y(m)} h={10 * ppm} onTap={onCell} />
            ))}
            {preview && preview.weekday === wd && (
              <div
                className="pointer-events-none"
                style={{
                  position: 'absolute', left: 2, right: 2, zIndex: 30, borderRadius: 8, border: `2px dashed ${preview.ok ? '#3F7A4A' : '#78716c'}`,
                  background: preview.ok ? 'rgba(134,239,172,.35)' : 'rgba(214,211,209,.5)',
                  top: y(toMinutes(preview.startTime)), height: y(toMinutes(preview.endTime)) - y(toMinutes(preview.startTime)),
                }}
              />
            )}
            {travel
              .filter((t) => t.weekday === wd)
              .map((t) => {
                const s = Math.max(range.start, toMinutes(t.startTime));
                const e = Math.min(range.end, toMinutes(t.endTime));
                if (e <= s) return null;
                return (
                  <button
                    key={`${t.ownerId}-${t.side}`}
                    type="button"
                    onClick={() => onTravel?.(t)}
                    aria-label={`이동 ${t.minutes}분`}
                    style={{
                      position: 'absolute', left: 2, right: 2, top: y(s) + 1, height: y(e) - y(s) - 2, borderRadius: 6, background: TRAVEL_BG, color: HARIN_COLORS.ink3,
                      fontSize: Math.min(scale.font.time, (y(e) - y(s)) * 0.7), display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, whiteSpace: 'nowrap', overflow: 'hidden',
                      outline: t.warnings.length ? '2px solid #f59e0b' : undefined,
                    }}
                  >
                    이동
                  </button>
                );
              })}
            {blocks
              .filter((g) => g.weekday === wd)
              .map((g) => (
                <BlockView
                  key={g.id}
                  g={g}
                  top={y(toMinutes(g.startTime))}
                  height={y(toMinutes(g.endTime)) - y(toMinutes(g.startTime))}
                  width={colW - 4}
                  scale={scale}
                  pad={pad}
                  editable={editable}
                  selected={selectedId === g.id}
                  dim={selectedId !== null && selectedId !== g.id}
                  dragging={draggingId === g.id}
                  onTap={onBlock}
                />
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function BlockView({
  g, top, height, width, scale, pad, editable, selected, dim, dragging, onTap,
}: {
  g: GridBlock;
  top: number;
  height: number;
  width: number;
  scale: HarinScale;
  pad: number;
  editable: boolean;
  selected: boolean;
  dim: boolean;
  dragging: boolean;
  onTap?: (id: string) => void;
}) {
  const drag = useDraggable({ id: `block:${g.id}`, disabled: !editable });
  const t = drag.transform;
  const narrow = scale.size === 'phone';
  return (
    <div style={{ position: 'absolute', left: 2, right: 2, top: top + 1, height: height - 2, zIndex: dragging ? 50 : selected ? 20 : 10, transform: t ? `translate3d(${t.x}px, ${t.y}px, 0)` : undefined }}>
      <button
        ref={drag.setNodeRef}
        type="button"
        data-harin-block={g.id}
        aria-label={`${g.look.name} ${WEEKDAY_LABEL[g.weekday]}`}
        onClick={() => onTap?.(g.id)}
        {...drag.listeners}
        {...drag.attributes}
        className="block h-full w-full select-none overflow-hidden text-left [-webkit-touch-callout:none]"
        style={{
          ...blockSurface(g.palette, scale.size === 'phone' ? 8 : 10, pad),
          opacity: dragging ? 0.9 : dim ? 0.75 : 1,
          boxShadow: selected ? `0 0 0 3px ${HARIN_COLORS.accent}` : dragging ? '0 8px 20px rgba(0,0,0,.25)' : undefined,
        }}
      >
        <BlockBox g={g} height={height - 2} width={width} font={{ name: scale.font.name, time: scale.font.time, item: scale.font.item, min: scale.font.min }} iconPx={scale.icon} narrow={narrow} />
      </button>
      {editable && selected && <ResizeHandle id={g.id} />}
    </div>
  );
}

/** 선택한 블록 아래 끝 손잡이: 위아래로 끌어 길이 조절 */
function ResizeHandle({ id }: { id: string }) {
  const drag = useDraggable({ id: `resize:${id}` });
  return (
    <button ref={drag.setNodeRef} type="button" aria-label="끌어서 길이 바꾸기" {...drag.listeners} {...drag.attributes} className="absolute inset-x-1 -bottom-3 z-30 flex h-6 touch-none items-center justify-center">
      <span className="h-2.5 w-10 rounded-full border-2 border-white shadow" style={{ background: HARIN_COLORS.accent }} />
    </button>
  );
}

function Cell({ weekday, start, top, h, onTap }: { weekday: number; start: string; top: number; h: number; onTap?: (weekday: number, start: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `cell:${weekday}|${start}` });
  return (
    <button
      ref={setNodeRef}
      type="button"
      tabIndex={-1}
      aria-label={`${WEEKDAY_LABEL[weekday]} ${start}`}
      onClick={() => onTap?.(weekday, start)}
      className="absolute inset-x-0"
      style={{ top, height: h, background: isOver ? HARIN_COLORS.accentSoft : undefined }}
    />
  );
}
