// 하린이 시간표 이미지(SPEC_harin 9·21장, 11단계 개정). 폰 세로 하나만(1080px 폭). 5일 전체 + 토·일 칸 + (선택) 오늘의 숙제 + 범례.
// 글자 우선: 블록 안 글자가 필요한 높이만큼 그 시간 구간을 늘리고(growLayout), 그래서 이미지 높이는 필요하면 1920보다 길어진다.
// 블록 내용은 폰 시간표와 같은 BlockContent를 쓴다. 제목을 뺀 글자는 11단계에서 약 15% 키웠다.
import { forwardRef, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fromMinutes, shortTime, toMinutes } from '../../engine/classTime.ts';
import { KID_WEEKDAYS, growLayout, type GrowLayout, type TravelBlock } from '../../engine/harin/index.ts';
import { BlockContent, blockBoxStyle } from './BlockContent.tsx';
import type { GridBlock } from './HarinGrid.tsx';
import { TRAVEL_STYLE } from './HarinGrid.tsx';
import { WEEKDAY_LABEL } from './harinModel.ts';
import { WeekendBoard, type WeekendDay } from './WeekendBoard.tsx';

export const POSTER_WIDTH = 1080;
/** 최소 높이(9:16). 글자가 많으면 이보다 길어진다 */
export const POSTER_MIN_HEIGHT = 1920;

export interface LegendItem {
  emoji: string;
  name: string;
  color: string | null;
}

export interface PosterHomework {
  label: string;
  items: { emoji: string; name: string; done: boolean; memo?: string | null }[];
}

const PAD = 40;
const HEAD_H = 150;
const DAY_HEAD_H = 64; // 56 → 요일 글자 키움
const LABEL_W = 74;
/** 블록 글자 기본 크기(px). 예전 26의 약 115% */
const BASE_FONT = 30;
const HW_MAX = 6;

export const HarinPoster = forwardRef<
  HTMLDivElement,
  {
    name: string;
    memo: string | null;
    range: { start: number; end: number };
    blocks: GridBlock[];
    travel: TravelBlock[];
    travelEmoji: string;
    legend: LegendItem[];
    /** 시간표 맨 아래 토·일 칸 */
    weekend: WeekendDay[];
    /** 있으면 시간표 아래에 오늘의 숙제를 같이 그린다 */
    homework?: PosterHomework | null;
    /** 이미지 높이가 정해지면(저장 크기) 알려 준다 */
    onHeight?: (h: number) => void;
  }
>(function HarinPoster({ name, memo, range, blocks, travel, travelEmoji, legend, weekend, homework, onHeight }, ref) {
  const colW = (POSTER_WIDTH - PAD * 2 - LABEL_W) / 5; // 요일 한 칸(바깥 여백 포함)
  const blockW = colW - 8 - 12; // 요일 칸(mx-1) 안쪽에서 좌우 6px씩 뺀 블록 폭
  const unit = Math.max(1.7, Math.min(2.3, 1254 / (range.end - range.start))); // 1분당 기본 높이(px)
  const f = BASE_FONT;

  const sorted = useMemo(() => [...blocks].sort((a, b) => a.block.weekday - b.block.weekday || toMinutes(a.block.startTime) - toMinutes(b.block.startTime)), [blocks]);
  const sig = useMemo(
    () => JSON.stringify(blocks.map((g) => [g.block.id, g.block.startTime, g.block.endTime, g.look.name, g.look.place, (g.items ?? []).map((i) => [i.title, i.minutes, g.itemNotes?.get(i.id) ?? ''])])),
    [blocks],
  );

  // 글자가 필요한 높이 측정(보이지 않는 복사본). 글꼴이 늦게 불러와져도 다시 잰다
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [needs, setNeeds] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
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
  }, [sig]);

  const layout: GrowLayout = useMemo(
    () =>
      growLayout({
        start: range.start,
        end: range.end,
        unit,
        blocks: blocks.map((g) => ({ id: g.block.id, start: toMinutes(g.block.startTime), end: toMinutes(g.block.endTime), need: needs[g.block.id] ?? 0 })),
      }),
    [range.start, range.end, unit, blocks, needs],
  );
  const gridH = layout.total;

  // 이미지 전체 높이(저장할 때 이 높이로 찍는다)
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRefs = (el: HTMLDivElement | null) => {
    rootRef.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) ref.current = el;
  };
  const lastH = useRef(0);
  useLayoutEffect(() => {
    const h = rootRef.current?.offsetHeight ?? 0;
    if (h && h !== lastH.current) {
      lastH.current = h;
      onHeight?.(h);
    }
  });

  const slots: number[] = [];
  for (let m = Math.ceil(range.start / 30) * 30; m <= range.end; m += 30) slots.push(m);
  const showHalf = (m: number) => layout.yOf(m + 30) - layout.yOf(m) >= f * 1.1;

  return (
    <div
      ref={setRefs}
      data-poster
      style={{
        width: POSTER_WIDTH,
        minHeight: POSTER_MIN_HEIGHT,
        padding: PAD,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Jua', 'Pretendard', sans-serif",
        background: 'linear-gradient(180deg, #fff1f5 0%, #fff7f2 40%, #f5fbff 100%)',
      }}
      className="relative overflow-hidden text-stone-800"
    >
      {/* 제목: 크기 그대로 */}
      <div style={{ height: HEAD_H, flexShrink: 0 }} className="flex flex-col items-center justify-center text-center">
        <div style={{ fontSize: 64 }} className="leading-tight text-rose-500">
          🌷 하린이 시간표 <span className="text-stone-500">· {name}</span>
        </div>
        {memo && (
          <div style={{ fontSize: 34 }} className="text-stone-500">
            {memo}
          </div>
        )}
      </div>

      <div className="flex" style={{ height: DAY_HEAD_H, flexShrink: 0 }}>
        <div style={{ width: LABEL_W }} />
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} className="flex-1 text-center text-rose-500" style={{ fontSize: 46 }}>
            {WEEKDAY_LABEL[wd]}
          </div>
        ))}
      </div>

      <div className="flex" style={{ height: gridH, flexShrink: 0 }}>
        <div className="relative" style={{ width: LABEL_W }}>
          {slots.map((m) => {
            const hour = m % 60 === 0;
            if (!hour && !showHalf(m)) return null;
            return (
              <span
                key={m}
                className={`absolute right-2 -translate-y-1/2 leading-none ${hour ? 'text-stone-600' : 'text-stone-400'}`}
                style={{ top: layout.yOf(m), fontSize: hour ? 30 : 21 }}
              >
                {shortTime(fromMinutes(m))}
              </span>
            );
          })}
        </div>
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} className="relative mx-1 flex-1 rounded-[20px] bg-white/80" style={{ boxShadow: 'inset 0 0 0 2px #fde4ec' }}>
            {slots.map((m) => (
              <div key={m} className={`absolute inset-x-0 ${m % 60 === 0 ? 'border-t-2 border-rose-100' : 'border-t border-dashed border-rose-50'}`} style={{ top: layout.yOf(m) }} />
            ))}
            {travel
              .filter((t) => t.weekday === wd)
              .map((t) => {
                const s = Math.max(range.start, toMinutes(t.startTime));
                const e = Math.min(range.end, toMinutes(t.endTime));
                if (e <= s) return null;
                const h = layout.yOf(e) - layout.yOf(s);
                return (
                  <div
                    key={`${t.ownerId}-${t.side}`}
                    className="absolute inset-x-3 flex items-center justify-center overflow-hidden rounded-xl text-stone-500"
                    style={{ ...TRAVEL_STYLE, top: layout.yOf(s), height: h, fontSize: Math.min(f * 0.8, h * 0.7) }}
                  >
                    <span className="rounded-full bg-white/85 px-2 leading-none">
                      {travelEmoji} {t.minutes}분
                    </span>
                  </div>
                );
              })}
            {sorted
              .filter((g) => g.block.weekday === wd)
              .map((g) => {
                const top = layout.yOf(toMinutes(g.block.startTime));
                const h = layout.yOf(toMinutes(g.block.endTime)) - top;
                return (
                  <div key={g.block.id} data-poster-block={g.block.id} className="absolute overflow-hidden" style={{ left: 6, right: 6, top, height: h, ...blockBoxStyle(g.look.color) }}>
                    <BlockContent g={g} f={f} />
                  </div>
                );
              })}
          </div>
        ))}
      </div>

      {/* 토·일 칸 */}
      <div style={{ marginTop: 22, flexShrink: 0 }}>
        <WeekendBoard days={weekend} f={f * 0.9} />
      </div>

      {homework && (
        <div style={{ marginTop: 22, flexShrink: 0 }} className="flex flex-col justify-center">
          <div className="rounded-[24px] bg-white/90 px-5 py-3 shadow-sm" style={{ boxShadow: 'inset 0 0 0 2px #bae6fd' }}>
            <div className="text-sky-600" style={{ fontSize: 39 }}>
              ✏️ {homework.label}
              {homework.items.length > 0 && homework.items.every((i) => i.done) ? ' · 다 했어요! 🎉' : ''}
            </div>
            {homework.items.length === 0 ? (
              <div className="text-stone-500" style={{ fontSize: 32 }}>
                숙제가 없어요 🎈
              </div>
            ) : (
              <div className="flex flex-wrap gap-x-5 gap-y-1" style={{ fontSize: 32 }}>
                {homework.items.slice(0, HW_MAX).map((it, i) => (
                  <span key={i} className={it.done ? 'text-stone-400 line-through' : ''} style={{ maxWidth: 500, overflowWrap: 'anywhere' }}>
                    {it.done ? '✅' : '⬜'} {it.emoji} {it.name}
                    {it.memo ? (
                      <span className="text-sky-700" style={{ fontSize: 24, marginLeft: 6 }}>
                        {it.memo}
                      </span>
                    ) : null}
                  </span>
                ))}
                {homework.items.length > HW_MAX && <span className="text-stone-500">외 {homework.items.length - HW_MAX}개</span>}
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ marginTop: 'auto', paddingTop: 22, flexShrink: 0 }} className="flex flex-wrap content-center items-center justify-center gap-x-3 gap-y-2 px-2">
        {legend.map((l) => (
          <span key={`${l.emoji}${l.name}`} className="flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1 shadow-sm" style={{ fontSize: 30 }}>
            <span className="inline-block rounded-full" style={{ width: 25, height: 25, ...(l.color ? { backgroundColor: l.color } : TRAVEL_STYLE) }} />
            {l.emoji} {l.name}
          </span>
        ))}
      </div>

      {/* 측정용(보이지 않음): 블록마다 글자가 필요한 높이 */}
      <div ref={measureRef} aria-hidden style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', pointerEvents: 'none', width: blockW }}>
        {sorted.map((g) => (
          <div key={g.block.id} data-m={g.block.id} style={{ width: blockW, ...blockBoxStyle(g.look.color) }}>
            <BlockContent g={g} f={f} />
          </div>
        ))}
      </div>
    </div>
  );
});
