// 하린 시간표 이미지 — "하린이가 보는 그림"(docs/harin/DESIGN.md 이미지 저장, 시안 v4 ④). 항상 세로 한 장 1080×1920.
// 세로 규칙(engine/harin/posterFit.ts): 숙제가 가장 많은 블록이 다 들어가게 1분당 높이를 먼저 정하고 → 남는 공간까지 써서 1920을 채움 →
// 2400을 넘을 때만 2400에 맞춰 줄이고, 그때만 "+N개 더"와 아래 "칸에 다 못 넣은 숙제" 목록을 쓴다.
import { forwardRef, useLayoutEffect, useRef } from 'react';
import { toMinutes } from '../../engine/classTime.ts';
import {
  KID_WEEKDAYS, POSTER_H, POSTER_MAX_H, POSTER_W, hourLabel, hourMarks, planPoster, posterVisibleItems, yOfMinute, type PosterPlan, type TravelBlock,
} from '../../engine/harin/index.ts';
import { PosterBlock } from './PosterBlock.tsx';
import type { GridBlock } from './HarinGrid.tsx';
import { HARIN_COLORS, TRAVEL_BG } from './harinTheme.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';
import { WEEKEND_POSTER, WeekendBoard } from './WeekendBoard.tsx';
import { weekendVisible, type WeekendCard } from './weekendModel.ts';

export const POSTER_WIDTH = POSTER_W;
export const POSTER_HEIGHT = POSTER_H;
export { POSTER_MAX_H as POSTER_MAX_HEIGHT };

export interface LegendItem {
  name: string;
  /** 바탕색(없으면 이동 빗금) */
  bg: string | null;
}

export interface DaySummary {
  homeworkMinutes: number;
  freeMinutes: number;
}

const PAD_X = 40;
const PAD_Y = 50;
const AXIS_W = 56;
const GAP = 10;
const TRAVEL_BG_POSTER = 'repeating-linear-gradient(135deg, #EFEAE2 0 10px, #F8F5F0 10px 20px)';

/** 줄여서 저장하는 이미지에서 블록에 다 못 넣은 숙제(요일별) */
export function hiddenHomeworks(blocks: GridBlock[], ppm: number): Record<number, { name: string; minutes: number | null }[]> {
  const out: Record<number, { name: string; minutes: number | null }[]> = {};
  for (const g of blocks) {
    const h = (toMinutes(g.endTime) - toMinutes(g.startTime)) * ppm - 4;
    const vis = posterVisibleItems(h, g.items.length);
    const hidden = g.items.slice(vis.shown);
    if (hidden.length) (out[g.weekday] ??= []).push(...hidden.map((i) => ({ name: i.name, minutes: i.minutes })));
  }
  return out;
}

/** 이 시간표 이미지의 세로 크기 계획 */
export function planFor(range: { start: number; end: number }, blocks: GridBlock[], weekend: WeekendCard[]): PosterPlan {
  const rows = Math.ceil(Math.max(0, ...weekend.map((c) => weekendVisible(c.chips).shown.length + (weekendVisible(c.chips).more ? 1 : 0))) / 2);
  return planPoster({
    span: range.end - range.start,
    blocks: blocks.map((g) => ({ minutes: toMinutes(g.endTime) - toMinutes(g.startTime), itemCount: g.items.length })),
    weekendRows: rows,
    hiddenLines: (ppm) => Object.keys(hiddenHomeworks(blocks, ppm)).length,
  });
}

export const HarinPoster = forwardRef<
  HTMLDivElement,
  {
    name: string;
    memo: string | null;
    range: { start: number; end: number };
    blocks: GridBlock[];
    travel: TravelBlock[];
    legend: LegendItem[];
    summaries: Record<number, DaySummary>;
    /** 시간표 맨 아래 주말 숙제 칸 */
    weekend: WeekendCard[];
    /** 이미지 높이가 정해지면(저장 크기) 알려 준다 */
    onHeight?: (h: number) => void;
  }
>(function HarinPoster({ name, memo, range, blocks, travel, legend, summaries, weekend, onHeight }, ref) {
  const plan = planFor(range, blocks, weekend);
  const { ppm } = plan;
  const gridH = (range.end - range.start) * ppm;
  const y = (m: number) => yOfMinute(m, range.start, ppm);
  const hidden = plan.overflow ? hiddenHomeworks(blocks, ppm) : {};
  const hours = hourMarks(range.start, range.end);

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

  return (
    <div
      ref={setRefs}
      data-poster
      data-poster-overflow={plan.overflow ? '1' : '0'}
      style={{
        width: POSTER_W, minHeight: plan.height, maxHeight: POSTER_MAX_H, padding: `${PAD_Y}px ${PAD_X}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        fontFamily: "'Pretendard', system-ui, sans-serif", background: HARIN_COLORS.bg, color: HARIN_COLORS.ink,
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <div style={{ fontFamily: "'Jua', 'Pretendard', sans-serif", fontSize: 66, color: HARIN_COLORS.accent, lineHeight: 1.1 }}>{name}</div>
        {memo && <div style={{ fontSize: 26, color: HARIN_COLORS.ink3, marginTop: 6 }}>{memo}</div>}
      </div>

      <div style={{ display: 'flex', gap: GAP, marginBottom: 8 }}>
        <div style={{ width: AXIS_W, flexShrink: 0 }} />
        {KID_WEEKDAYS.map((wd) => {
          const s = summaries[wd];
          return (
            <div key={wd} style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.2 }}>{WEEKDAY_LABEL[wd]}</div>
              {s && (
                <div style={{ fontSize: 22, color: HARIN_COLORS.ink3, lineHeight: 1.25 }}>
                  숙제 <b style={{ color: '#7A5A00', fontWeight: 700 }}>{s.homeworkMinutes}분</b>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: GAP, height: gridH, flexShrink: 0 }}>
        <div style={{ position: 'relative', width: AXIS_W, flexShrink: 0 }}>
          {hours.map((m) => (
            <span key={m} className="tabular-nums" style={{ position: 'absolute', right: 6, top: y(m), transform: 'translateY(-50%)', fontSize: 22, color: HARIN_COLORS.ink3, lineHeight: 1 }}>
              {hourLabel(m)}
            </span>
          ))}
        </div>
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} style={{ position: 'relative', flex: 1, background: '#fff', borderRadius: 20, border: `2px solid ${HARIN_COLORS.line}` }}>
            {hours.map((m) => (
              <div key={m} style={{ position: 'absolute', left: 0, right: 0, top: y(m), borderTop: `2px solid ${HARIN_COLORS.line2}` }} />
            ))}
            {travel
              .filter((t) => t.weekday === wd)
              .map((t) => {
                const s = Math.max(range.start, toMinutes(t.startTime));
                const e = Math.min(range.end, toMinutes(t.endTime));
                if (e <= s) return null;
                const h = y(e) - y(s) - 4;
                return (
                  <div key={`${t.ownerId}-${t.side}`} style={{ position: 'absolute', left: 4, right: 4, top: y(s) + 2, height: h, borderRadius: 12, background: TRAVEL_BG_POSTER, color: HARIN_COLORS.ink3, fontSize: Math.min(19, h * 0.7), display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    이동
                  </div>
                );
              })}
            {blocks
              .filter((g) => g.weekday === wd)
              .map((g) => {
                const top = y(toMinutes(g.startTime));
                const h = y(toMinutes(g.endTime)) - top - 4;
                return (
                  <div key={g.id} style={{ position: 'absolute', left: 4, right: 4, top: top + 2, height: h }}>
                    <PosterBlock g={g} height={h} hideOverflow={plan.overflow} />
                  </div>
                );
              })}
          </div>
        ))}
      </div>

      <WeekendBoard cards={weekend} sizes={WEEKEND_POSTER} poster />

      {Object.keys(hidden).length > 0 && (
        <div data-poster-hidden style={{ marginTop: 18, fontSize: 26, lineHeight: 1.35, color: HARIN_COLORS.ink2 }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: HARIN_COLORS.ink3, marginBottom: 4 }}>칸에 다 못 넣은 숙제</div>
          {KID_WEEKDAYS.filter((wd) => hidden[wd]).map((wd) => (
            <div key={wd}>
              <b style={{ color: HARIN_COLORS.ink }}>{WEEKDAY_LABEL[wd]}</b> {hidden[wd].map((i) => `${i.name}${i.minutes ? ` ${i.minutes}분` : ''}`).join(' · ')}
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 'auto', paddingTop: 18, flexShrink: 0, display: 'flex', flexWrap: 'wrap', gap: '8px 20px', justifyContent: 'center', alignItems: 'center', fontSize: 23, color: HARIN_COLORS.ink2 }}>
        {legend.map((l) => (
          <span key={l.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <i style={{ width: 22, height: 22, borderRadius: 6, display: 'inline-block', background: l.bg ?? TRAVEL_BG }} />
            {l.name}
          </span>
        ))}
      </div>
    </div>
  );
});
