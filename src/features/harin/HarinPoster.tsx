// 하린이 시간표 이미지(SPEC_harin 9·21장). 5일 전체, 보이는 범위. 위: "하린이 시간표 · 버전 이름", 아래: 범례.
// 폰 세로(1080×1920)와 출력용 가로(1600×1130) 두 가지.
// 9단계: 이미지용으로 따로 그린다 — 블록 높이를 글자에 맞게 늘리고(시간 비율보다 글자 우선, elasticLayout),
// 제목·할 일 이름은 줄바꿈으로 전체를 보여 준다. 그래도 안 들어가는 블록은 이미지 아래 "요일별 상세" 목록에 전체 이름을 적는다.
import { forwardRef, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fromMinutes, shortTime, toMinutes } from '../../engine/classTime.ts';
import { KID_WEEKDAYS, elasticLayout, type ElasticLayout, type TravelBlock } from '../../engine/harin/index.ts';
import type { GridBlock } from './HarinGrid.tsx';
import { TRAVEL_STYLE } from './HarinGrid.tsx';
import { WEEKDAY_LABEL } from './harinModel.ts';

export type PosterRatio = 'portrait' | 'landscape';
export const POSTER_SIZE: Record<PosterRatio, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1920 },
  landscape: { width: 1600, height: 1130 },
};

export interface LegendItem {
  emoji: string;
  name: string;
  color: string | null;
}

export interface PosterHomework {
  label: string;
  items: { emoji: string; name: string; done: boolean }[];
}

/** 글자 크기를 줄여 가며 맞춰 보는 배율(1부터 차례로) */
const SCALES = [1, 0.92, 0.84, 0.76, 0.68];

interface Fit {
  sig: string;
  scaleIdx: number;
  /** 상세 목록으로 넘긴 블록 id */
  short: Set<string>;
}

interface Placed {
  layout: ElasticLayout;
  gridH: number;
  scale: number;
  short: Set<string>;
}

export const HarinPoster = forwardRef<
  HTMLDivElement,
  {
    ratio: PosterRatio;
    name: string;
    memo: string | null;
    range: { start: number; end: number };
    blocks: GridBlock[];
    travel: TravelBlock[];
    travelEmoji: string;
    legend: LegendItem[];
    /** 있으면 시간표 아래에 오늘의 숙제를 같이 그린다 */
    homework?: PosterHomework | null;
  }
>(function HarinPoster({ ratio, name, memo, range, blocks, travel, travelEmoji, legend, homework }, ref) {
  const { width, height } = POSTER_SIZE[ratio];
  const portrait = ratio === 'portrait';
  const pad = portrait ? 40 : 44;
  const headH = portrait ? 150 : 104;
  const legendH = portrait ? 190 : 96;
  const dayHeadH = portrait ? 56 : 44;
  const labelW = portrait ? 64 : 70;
  const hwMax = portrait ? 6 : 8;
  const hwH = homework ? (portrait ? 190 : 108) : 0;
  const baseGridH = height - pad * 2 - headH - legendH - dayHeadH - hwH;
  const u0 = baseGridH / (range.end - range.start);
  const baseFont = Math.max(14, Math.min(26, u0 * 9));
  const colW = (width - pad * 2 - labelW) / 5; // 요일 한 칸(바깥 여백 포함)
  const blockW = colW - 8 - 12; // 요일 칸(mx-1) 안쪽에서 좌우 6px씩 뺀 블록 폭
  const detailsW = width - pad * 2;

  const sig = useMemo(
    () =>
      JSON.stringify([
        ratio,
        range,
        blocks.map((g) => [g.block.id, g.block.startTime, g.block.endTime, g.look.name, g.look.place, (g.items ?? []).map((i) => [i.title, i.minutes])]),
        homework ? 1 : 0,
      ]),
    [ratio, range, blocks, homework],
  );
  const [fitState, setFit] = useState<Fit>({ sig: '', scaleIdx: 0, short: new Set() });
  // 입력이 바뀌면 처음(글자 100%, 상세 목록 없음)부터 다시 맞춘다. 같은 입력이면 같은 객체를 써서 효과가 되풀이되지 않게 한다
  const fresh = useMemo<Fit>(() => ({ sig, scaleIdx: 0, short: new Set() }), [sig]);
  const fit: Fit = fitState.sig === sig ? fitState : fresh;
  const f = baseFont * SCALES[fit.scaleIdx];
  const [placed, setPlaced] = useState<Placed | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  const sorted = useMemo(() => [...blocks].sort((a, b) => a.block.weekday - b.block.weekday || toMinutes(a.block.startTime) - toMinutes(b.block.startTime)), [blocks]);
  const shortBlocks = sorted.filter((g) => fit.short.has(g.block.id));

  // 측정 → 늘임표 계산. 안 들어가면 글자를 줄이거나, 그래도 안 되면 블록을 하나씩 상세 목록으로 넘기고 다시 계산한다
  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;
    const need = new Map<string, number>();
    root.querySelectorAll<HTMLElement>('[data-m]').forEach((el) => need.set(el.dataset.m!, el.offsetHeight));
    const detailsEl = root.querySelector<HTMLElement>('[data-md]');
    const detailsH = fit.short.size > 0 && detailsEl ? detailsEl.offsetHeight + 12 : 0;
    const gridH = baseGridH - detailsH;
    const layout = elasticLayout({
      start: range.start,
      end: range.end,
      gridH,
      blocks: blocks.map((g) => ({ id: g.block.id, start: toMinutes(g.block.startTime), end: toMinutes(g.block.endTime), need: need.get(g.block.id) ?? 0 })),
    });
    if (layout.ok) {
      setPlaced({ layout, gridH, scale: SCALES[fit.scaleIdx], short: fit.short });
      return;
    }
    if (fit.scaleIdx < SCALES.length - 1) {
      setFit({ sig, scaleIdx: fit.scaleIdx + 1, short: fit.short });
      return;
    }
    // 글자를 가장 작게 해도 안 들어간다 → 비율 대비 모자란 블록부터 상세 목록으로
    const remaining = blocks
      .filter((g) => !fit.short.has(g.block.id))
      .map((g) => ({ g, deficit: (need.get(g.block.id) ?? 0) - (toMinutes(g.block.endTime) - toMinutes(g.block.startTime)) * u0 }))
      .sort((a, b) => b.deficit - a.deficit);
    if (remaining.length > 0) {
      setFit({ sig, scaleIdx: SCALES.length - 1, short: new Set([...fit.short, remaining[0].g.block.id]) });
      return;
    }
    // 모두 상세 목록으로 넘겨도 안 맞으면 시간 비율대로 그린다(마지막 수단)
    setPlaced({ layout, gridH, scale: SCALES[fit.scaleIdx], short: fit.short });
  }, [sig, fit.scaleIdx, fit.short, baseGridH, range.start, range.end, blocks, u0]);

  const layout = placed?.layout ?? null;
  const gridH = placed?.gridH ?? baseGridH;
  const fp = placed ? baseFont * placed.scale : f;
  const shortSet = placed?.short ?? fit.short;
  const slots: number[] = [];
  for (let m = Math.ceil(range.start / 30) * 30; m <= range.end; m += 30) slots.push(m);
  const showHalf = (m: number) => (layout ? layout.yOf(m + 30) - layout.yOf(m) >= fp * 1.1 : true);

  return (
    <div
      ref={ref}
      style={{ width, height, padding: pad, fontFamily: "'Jua', 'Pretendard', sans-serif", background: 'linear-gradient(180deg, #fff1f5 0%, #fff7f2 40%, #f5fbff 100%)' }}
      className="relative overflow-hidden text-stone-800"
    >
      <div style={{ height: headH }} className="flex flex-col items-center justify-center text-center">
        <div style={{ fontSize: portrait ? 64 : 52 }} className="leading-tight text-rose-500">
          🌷 하린이 시간표 <span className="text-stone-500">· {name}</span>
        </div>
        {memo && (
          <div style={{ fontSize: portrait ? 30 : 24 }} className="text-stone-500">
            {memo}
          </div>
        )}
      </div>

      <div className="flex" style={{ height: dayHeadH }}>
        <div style={{ width: labelW }} />
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} className="flex-1 text-center text-rose-500" style={{ fontSize: portrait ? 40 : 32 }}>
            {WEEKDAY_LABEL[wd]}
          </div>
        ))}
      </div>

      <div className="flex" style={{ height: gridH }}>
        <div className="relative" style={{ width: labelW }}>
          {layout &&
            slots.map((m) => {
              const hour = m % 60 === 0;
              if (!hour && !showHalf(m)) return null;
              return (
                <span
                  key={m}
                  className={`absolute right-2 -translate-y-1/2 leading-none ${hour ? 'text-stone-600' : 'text-stone-400'}`}
                  style={{ top: layout.yOf(m), fontSize: hour ? (portrait ? 26 : 22) : portrait ? 18 : 16 }}
                >
                  {shortTime(fromMinutes(m))}
                </span>
              );
            })}
        </div>
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} className="relative mx-1 flex-1 rounded-[20px] bg-white/80" style={{ boxShadow: 'inset 0 0 0 2px #fde4ec' }}>
            {layout &&
              slots.map((m) => (
                <div key={m} className={`absolute inset-x-0 ${m % 60 === 0 ? 'border-t-2 border-rose-100' : 'border-t border-dashed border-rose-50'}`} style={{ top: layout.yOf(m) }} />
              ))}
            {layout &&
              travel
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
                      style={{ ...TRAVEL_STYLE, top: layout.yOf(s), height: h, fontSize: Math.min(fp * 0.8, h * 0.7) }}
                    >
                      <span className="rounded-full bg-white/85 px-2 leading-none">
                        {travelEmoji} {t.minutes}분
                      </span>
                    </div>
                  );
                })}
            {layout &&
              sorted
                .filter((g) => g.block.weekday === wd)
                .map((g) => {
                  const top = layout.yOf(toMinutes(g.block.startTime));
                  const h = layout.yOf(toMinutes(g.block.endTime)) - top;
                  return (
                    <div key={g.block.id} data-poster-block={g.block.id} className="absolute overflow-hidden" style={{ left: 6, right: 6, top, height: h, ...blockBox(g.look.color) }}>
                      <BlockContent g={g} f={fp} short={shortSet.has(g.block.id)} index={shortIndex(sorted, shortSet, g.block.id)} />
                    </div>
                  );
                })}
          </div>
        ))}
      </div>

      {/* 요일별 상세: 이미지 안에서 글자가 안 들어간 블록의 전체 이름 */}
      {placed && shortSet.size > 0 && <DetailList blocks={sorted} short={shortSet} f={fp} width={detailsW} />}

      {homework && (
        <div style={{ height: hwH }} className="flex flex-col justify-center">
          <div className="rounded-[24px] bg-white/90 px-4 py-2 shadow-sm" style={{ boxShadow: 'inset 0 0 0 2px #bae6fd' }}>
            <div className="text-sky-600" style={{ fontSize: portrait ? 34 : 26 }}>
              ✏️ {homework.label}
              {homework.items.length > 0 && homework.items.every((i) => i.done) ? ' · 다 했어요! 🎉' : ''}
            </div>
            {homework.items.length === 0 ? (
              <div className="text-stone-500" style={{ fontSize: portrait ? 28 : 22 }}>
                숙제가 없어요 🎈
              </div>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ fontSize: portrait ? 28 : 21 }}>
                {homework.items.slice(0, hwMax).map((it, i) => (
                  <span key={i} className={`truncate ${it.done ? 'text-stone-400 line-through' : ''}`} style={{ maxWidth: portrait ? 460 : 340 }}>
                    {it.done ? '✅' : '⬜'} {it.emoji} {it.name}
                  </span>
                ))}
                {homework.items.length > hwMax && <span className="text-stone-500">외 {homework.items.length - hwMax}개</span>}
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ height: legendH }} className="flex flex-wrap content-center items-center justify-center gap-x-3 gap-y-2 px-2">
        {legend.map((l) => (
          <span key={`${l.emoji}${l.name}`} className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 shadow-sm" style={{ fontSize: portrait ? 26 : 20 }}>
            <span className="inline-block rounded-full" style={{ width: portrait ? 22 : 18, height: portrait ? 22 : 18, ...(l.color ? { backgroundColor: l.color } : TRAVEL_STYLE) }} />
            {l.emoji} {l.name}
          </span>
        ))}
      </div>

      {/* 측정용(보이지 않음): 블록마다 글자가 필요한 높이, 상세 목록 높이 */}
      <div ref={measureRef} aria-hidden style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', pointerEvents: 'none', width: Math.max(blockW, detailsW) }}>
        {sorted.map((g) => (
          <div key={g.block.id} data-m={g.block.id} style={{ width: blockW, ...blockBox(g.look.color) }}>
            <BlockContent g={g} f={f} short={fit.short.has(g.block.id)} index={shortIndex(sorted, fit.short, g.block.id)} />
          </div>
        ))}
        <div data-md style={{ width: detailsW }}>
          {shortBlocks.length > 0 && <DetailList blocks={sorted} short={fit.short} f={f} width={detailsW} />}
        </div>
      </div>
    </div>
  );
});

/** 블록 바깥 상자(색·둥근 모서리·흰 테두리). 측정할 때도 같은 값을 써서 높이가 어긋나지 않게 한다 */
const blockBox = (color: string) => ({
  backgroundColor: color,
  borderRadius: 18,
  border: '3px solid #fff',
  padding: '4px 8px',
  boxSizing: 'border-box' as const,
  boxShadow: '0 3px 8px rgba(120,80,100,0.18)',
});

/** 상세 목록에 넘긴 블록의 번호(①②…). 블록 안에 번호를 달아 상세 목록과 짝을 맞춘다 */
function shortIndex(sorted: GridBlock[], short: Set<string>, id: string): number {
  if (!short.has(id)) return 0;
  return sorted.filter((g) => short.has(g.block.id)).findIndex((g) => g.block.id === id) + 1;
}

const CIRCLED = ['', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫', '⑬', '⑭', '⑮', '⑯', '⑰', '⑱', '⑲', '⑳'];
const circled = (n: number) => CIRCLED[n] ?? `(${n})`;

/** 블록 안 글자. 전체를 줄바꿈으로 보여 주고(말줄임 없음), short이면 제목만 두 줄까지 + 번호 */
function BlockContent({ g, f, short, index }: { g: GridBlock; f: number; short: boolean; index: number }) {
  const { block: b, look } = g;
  const items = g.items ?? [];
  const wrap = { overflowWrap: 'anywhere' as const, wordBreak: 'keep-all' as const, lineHeight: 1.2 };
  if (short) {
    return (
      <div>
        <div style={{ fontSize: f * 1.05, ...wrap, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {look.emoji} {look.name} <span className="text-stone-600">{circled(index)}</span>
        </div>
        <div className="text-stone-600" style={{ fontSize: f * 0.8, ...wrap }}>
          {shortTime(b.startTime)}~{shortTime(b.endTime)}
        </div>
      </div>
    );
  }
  return (
    <div>
      <div style={{ fontSize: f * 1.1, ...wrap }}>
        {look.emoji} {look.name}
      </div>
      <div className="text-stone-600" style={{ fontSize: f * 0.8, ...wrap }}>
        {shortTime(b.startTime)}~{shortTime(b.endTime)}
      </div>
      {look.place && (
        <div className="text-stone-500" style={{ fontSize: f * 0.75, ...wrap }}>
          📍{look.place}
        </div>
      )}
      {items.length > 0 && (
        <ul style={{ margin: '2px 0 0', padding: 0, listStyle: 'none' }}>
          {items.map((i) => (
            <li key={i.id} className={g.doneItemIds?.has(i.id) ? 'text-stone-400 line-through' : 'text-stone-700'} style={{ fontSize: f * 0.82, ...wrap }}>
              · {i.title}
              {i.minutes ? (
                <span style={{ fontSize: f * 0.62 }} className="ml-1 text-stone-500">
                  {i.minutes}분
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 요일별 상세 목록: 블록 안에 다 못 쓴 일정의 전체 이름 */
function DetailList({ blocks, short, f, width }: { blocks: GridBlock[]; short: Set<string>; f: number; width: number }) {
  const list = blocks.filter((g) => short.has(g.block.id));
  const font = Math.max(16, f * 0.85);
  return (
    <div data-poster-details style={{ width, marginTop: 12, background: 'rgba(255,255,255,0.92)', borderRadius: 20, padding: '10px 18px', boxSizing: 'border-box', boxShadow: 'inset 0 0 0 2px #fde4ec' }}>
      <div className="text-rose-500" style={{ fontSize: font * 1.15 }}>
        📋 요일별 상세
      </div>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {list.map((g, k) => (
          <li key={g.block.id} style={{ fontSize: font, lineHeight: 1.25, overflowWrap: 'anywhere' }}>
            <b>
              {circled(k + 1)} {WEEKDAY_LABEL[g.block.weekday]} {shortTime(g.block.startTime)}~{shortTime(g.block.endTime)}
            </b>{' '}
            {g.look.emoji} {g.look.name}
            {(g.items ?? []).length > 0 && (
              <span className="text-stone-600">
                {' — '}
                {(g.items ?? []).map((i) => `${i.title}${i.minutes ? ` ${i.minutes}분` : ''}`).join(' / ')}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
