// 하린 시간표 이미지(docs/harin/DESIGN.md "이미지 저장"). 항상 세로 한 장 1080×1920. 제목 = 시간표 이름.
// 범위가 길면 1분당 높이를 줄여 한 장에 맞춘다(글자는 줄이지 않음). 블록에 다 못 넣은 숙제는 아래에 "요일별 숨은 숙제"로 적고,
// 그래도 넘치면 세로를 최대 2400까지만 늘린다. 블록 규칙은 화면과 같다(BlockBox).
import { forwardRef, useLayoutEffect, useRef } from 'react';
import { toMinutes } from '../../engine/classTime.ts';
import { KID_WEEKDAYS, hourLabel, hourMarks, planBlockText, yOfMinute, type TravelBlock } from '../../engine/harin/index.ts';
import { BlockBox, blockSurface } from './BlockBox.tsx';
import type { GridBlock } from './HarinGrid.tsx';
import { HARIN_COLORS, TRAVEL_BG } from './harinTheme.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';
import { WEEKEND_POSTER, WeekendBoard } from './WeekendBoard.tsx';
import type { WeekendCard } from './weekendModel.ts';

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1920;
/** 숨은 숙제가 많을 때 늘어날 수 있는 최대 높이 */
export const POSTER_MAX_HEIGHT = 2400;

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
const AXIS_W = 70;
const GAP = 12;
/** 이미지 글자 크기(px). 최소: 블록 이름 26, 숙제 22 */
export const POSTER_FONT = { name: 30, time: 23, item: 26, min: 22 };
const ICON = 58;
const TITLE_H = 140;
const DAYHEAD_H = 100;
const WEEKEND_H = 330;
const LEGEND_H = 100;

/** 블록에 다 못 넣은 숙제(요일별). 화면과 같은 규칙(planBlockText)으로 센다 */
export function hiddenHomeworks(blocks: GridBlock[], ppm: number): Record<number, { name: string; minutes: number | null }[]> {
  const out: Record<number, { name: string; minutes: number | null }[]> = {};
  for (const g of blocks) {
    const h = (toMinutes(g.endTime) - toMinutes(g.startTime)) * ppm - 2;
    const plan = planBlockText({ heightPx: h, font: POSTER_FONT, itemCount: g.items.length });
    const hidden = plan.showTime ? g.items.slice(plan.fit) : g.items;
    if (hidden.length) (out[g.weekday] ??= []).push(...hidden.map((i) => ({ name: i.name, minutes: i.minutes })));
  }
  return out;
}

/** 숨은 숙제 칸이 차지할 높이(어림) */
const hiddenHeight = (hidden: Record<number, { name: string; minutes: number | null }[]>) => {
  const days = Object.values(hidden);
  if (days.length === 0) return 0;
  const lines = days.reduce((m, list) => m + Math.max(1, Math.ceil((list.reduce((n, i) => n + Array.from(i.name).length * 26 + 70, 0) + 80) / (POSTER_WIDTH - PAD_X * 2))), 0);
  return 50 + lines * 38;
};

/** 1분당 높이: 1920 안에 맞추되 너무 크거나 작지 않게 */
export function posterPpm(range: { start: number; end: number }, blocks: GridBlock[]) {
  const fixed = PAD_Y * 2 + TITLE_H + DAYHEAD_H + WEEKEND_H + LEGEND_H;
  const span = range.end - range.start;
  let ppm = Math.min(2.0, (POSTER_HEIGHT - fixed) / span);
  for (let i = 0; i < 3; i++) {
    ppm = Math.max(0.9, Math.min(2.0, (POSTER_HEIGHT - fixed - hiddenHeight(hiddenHomeworks(blocks, ppm))) / span));
  }
  return ppm;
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
  const colW = (POSTER_WIDTH - PAD_X * 2 - AXIS_W - GAP * 5) / 5;
  const ppm = posterPpm(range, blocks);
  const gridH = (range.end - range.start) * ppm;
  const y = (m: number) => yOfMinute(m, range.start, ppm);
  const hidden = hiddenHomeworks(blocks, ppm);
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
      style={{
        width: POSTER_WIDTH, minHeight: POSTER_HEIGHT, maxHeight: POSTER_MAX_HEIGHT, padding: `${PAD_Y}px ${PAD_X}px`, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        fontFamily: "'Pretendard', system-ui, sans-serif", background: HARIN_COLORS.bg, color: HARIN_COLORS.ink,
      }}
    >
      <div style={{ height: TITLE_H, flexShrink: 0, textAlign: 'center' }}>
        <div style={{ fontFamily: "'Jua', 'Pretendard', sans-serif", fontSize: 64, color: HARIN_COLORS.accent, lineHeight: 1.2 }}>{name}</div>
        {memo && <div style={{ fontSize: 30, color: HARIN_COLORS.ink3 }}>{memo}</div>}
      </div>

      <div style={{ display: 'flex', gap: GAP, height: DAYHEAD_H, flexShrink: 0 }}>
        <div style={{ width: AXIS_W, flexShrink: 0 }} />
        {KID_WEEKDAYS.map((wd) => {
          const s = summaries[wd];
          return (
            <div key={wd} style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: 36, fontWeight: 800 }}>{WEEKDAY_LABEL[wd]}</div>
              {s && (
                <div style={{ fontSize: 22, color: HARIN_COLORS.ink3, lineHeight: 1.25 }}>
                  숙제 <b style={{ color: HARIN_COLORS.studyInk }}>{s.homeworkMinutes}분</b>
                  <br />빈 <b style={{ color: HARIN_COLORS.freeInk }}>{s.freeMinutes}분</b>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: GAP, height: gridH, flexShrink: 0 }}>
        <div style={{ position: 'relative', width: AXIS_W, flexShrink: 0 }}>
          {hours.map((m) => (
            <span key={m} style={{ position: 'absolute', right: 4, top: y(m), transform: 'translateY(-50%)', fontSize: 22, color: HARIN_COLORS.ink3, lineHeight: 1 }}>
              {hourLabel(m)}
            </span>
          ))}
        </div>
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} style={{ position: 'relative', flex: 1, background: '#fff', borderRadius: 18, border: `2px solid ${HARIN_COLORS.line}` }}>
            {hours.map((m) => (
              <div key={m} style={{ position: 'absolute', left: 0, right: 0, top: y(m), borderTop: `2px solid ${HARIN_COLORS.line2}` }} />
            ))}
            {travel
              .filter((t) => t.weekday === wd)
              .map((t) => {
                const s = Math.max(range.start, toMinutes(t.startTime));
                const e = Math.min(range.end, toMinutes(t.endTime));
                if (e <= s) return null;
                const h = y(e) - y(s) - 2;
                return (
                  <div key={`${t.ownerId}-${t.side}`} style={{ position: 'absolute', left: 4, right: 4, top: y(s) + 1, height: h, borderRadius: 10, background: TRAVEL_BG, color: HARIN_COLORS.ink3, fontSize: Math.min(18, h * 0.7), display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    이동
                  </div>
                );
              })}
            {blocks
              .filter((g) => g.weekday === wd)
              .map((g) => {
                const top = y(toMinutes(g.startTime));
                const h = y(toMinutes(g.endTime)) - top - 2;
                return (
                  <div key={g.id} data-poster-block={g.id} style={{ position: 'absolute', left: 4, right: 4, top: top + 1, height: h, overflow: 'hidden', ...blockSurface(g.palette, 14, 8) }}>
                    <BlockBox g={g} height={h} width={colW - 8} font={POSTER_FONT} iconPx={ICON} iconMinH={110} narrow />
                  </div>
                );
              })}
          </div>
        ))}
      </div>

      <WeekendBoard cards={weekend} sizes={WEEKEND_POSTER} />

      {Object.keys(hidden).length > 0 && (
        <div data-poster-hidden style={{ marginTop: 18, fontSize: 26, lineHeight: 1.35, color: HARIN_COLORS.ink2 }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: HARIN_COLORS.ink3, marginBottom: 4 }}>칸에 다 못 넣은 숙제</div>
          {KID_WEEKDAYS.filter((wd) => hidden[wd]).map((wd) => (
            <div key={wd}>
              <b style={{ color: HARIN_COLORS.ink }}>{WEEKDAY_LABEL[wd]}</b>{' '}
              {hidden[wd].map((i) => `${i.name}${i.minutes ? ` ${i.minutes}` : ''}`).join(' · ')}
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 'auto', paddingTop: 22, flexShrink: 0, display: 'flex', flexWrap: 'wrap', gap: '8px 18px', justifyContent: 'center', alignItems: 'center', fontSize: 24, color: HARIN_COLORS.ink2 }}>
        {legend.map((l) => (
          <span key={l.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <i style={{ width: 24, height: 24, borderRadius: 7, display: 'inline-block', background: l.bg ?? TRAVEL_BG }} />
            {l.name}
          </span>
        ))}
        <span style={{ color: HARIN_COLORS.ink3 }}>숙제 옆 숫자 = 분</span>
      </div>
    </div>
  );
});
