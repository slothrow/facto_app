// A4 인쇄용 문서(PNG가 아니라 글자 그대로). 저장 이미지(하린이용) 규칙을 A4 크기로(시안 harin_print_v1).
// 쪽마다 같은 1분당 높이. 방학처럼 길면 2장: 1장째 제목·요일 머리, 2장째 작은 제목·요일 머리·주말 칸·범례, 오른쪽 위 "1 / 2".
import { toMinutes } from '../../../engine/classTime.ts';
import { A4, PRINT_METRICS, hourLabel, planPrint, yOfMinute, type PrintPlan, type TravelBlock } from '../../../engine/harin/index.ts';
import { KID_WEEKDAYS } from '../../../engine/harin/index.ts';
import { PosterBlock } from '../PosterBlock.tsx';
import type { GridBlock } from '../HarinGrid.tsx';
import type { DaySummary, LegendItem } from '../HarinPoster.tsx';
import { HARIN_COLORS as C } from '../harinTheme.ts';
import { WEEKDAY_LABEL } from '../harinModel.ts';
import { WEEKEND_PRINT, WeekendBoard } from '../WeekendBoard.tsx';
import { weekendVisible, type WeekendCard } from '../weekendModel.ts';

export interface PrintProps {
  name: string;
  memo: string | null;
  range: { start: number; end: number };
  blocks: GridBlock[];
  travel: TravelBlock[];
  legend: LegendItem[];
  summaries: Record<number, DaySummary>;
  weekend: WeekendCard[];
  mode: 'auto' | 'fit';
  /** 바탕색까지 인쇄(기본 꺼짐 = 흰 종이) */
  bg: boolean;
}

const M = PRINT_METRICS;
const AXIS = 34;
const GAP = 6;

/** 분 → "오전 8시", "오후 3시 50분", "밤 10시 40분" */
export function koClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const part = h < 12 ? '오전' : h < 19 ? '오후' : '밤';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${part} ${h12}시${m ? ` ${m}분` : ''}`;
}

export function planOf(p: Pick<PrintProps, 'range' | 'blocks' | 'travel' | 'weekend' | 'mode'>): PrintPlan {
  const rows = Math.ceil(Math.max(0, ...p.weekend.map((c) => weekendVisible(c.chips).shown.length + (weekendVisible(c.chips).more ? 1 : 0))) / 2);
  return planPrint({
    range: p.range,
    blocks: p.blocks.map((g) => ({ weekday: g.weekday, start: toMinutes(g.startTime), end: toMinutes(g.endTime), itemCount: g.items.length })),
    travel: p.travel.map((t) => ({ start: toMinutes(t.startTime), end: toMinutes(t.endTime) })),
    weekendRows: rows,
    mode: p.mode,
  });
}

export function PrintDocument(props: PrintProps) {
  const plan = planOf(props);
  return (
    <>
      {plan.pages.map((pg, i) => (
        <PrintPageView key={i} props={props} plan={plan} index={i} from={pg.from} to={pg.to} />
      ))}
    </>
  );
}

function PrintPageView({ props, plan, index, from, to }: { props: PrintProps; plan: PrintPlan; index: number; from: number; to: number }) {
  const { name, memo, blocks, travel, legend, summaries, weekend, bg } = props;
  const total = plan.pages.length;
  const first = index === 0;
  const last = index === total - 1;
  const ppm = plan.ppm;
  const H = (to - from) * ppm;
  const y = (m: number) => yOfMinute(m, from, ppm);
  const hours: number[] = [];
  for (let m = Math.ceil(from / 60) * 60; m <= to; m += 60) hours.push(m);
  const rangeText = `${koClock(from)} ~ ${koClock(to)}`;
  const sub = [memo, total > 1 ? rangeText : ''].filter(Boolean).join(' · ');
  const overflow = plan.overflow;

  return (
    <section
      className="harin-print-page"
      data-print-page={index + 1}
      style={{ position: 'relative', width: A4.w, height: A4.h, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: bg ? C.bg : '#fff', color: C.ink, fontFamily: "'Pretendard', system-ui, sans-serif" }}
    >
      {total > 1 && (
        <div style={{ position: 'absolute', right: 0, top: 0, fontSize: 12, color: C.ink3 }}>
          {index + 1} / {total}
        </div>
      )}
      {first ? (
        <>
          <div style={{ fontFamily: "'Jua', 'Pretendard', sans-serif", fontSize: 40, color: C.accent, textAlign: 'center', lineHeight: 1.1 }}>{name}</div>
          <div style={{ textAlign: 'center', fontSize: 14, color: C.ink3, margin: '4px 0 12px', minHeight: 18 }}>{sub}</div>
        </>
      ) : (
        <div style={{ fontFamily: "'Jua', 'Pretendard', sans-serif", fontSize: 22, color: C.accent, marginBottom: 8 }}>
          {name} <small style={{ fontFamily: "'Pretendard', sans-serif", fontSize: 12, color: C.ink3, marginLeft: 8 }}>{rangeText}</small>
        </div>
      )}

      <div style={{ display: 'flex', gap: GAP, marginBottom: 5 }}>
        <div style={{ width: AXIS, flexShrink: 0 }} />
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} style={{ flex: 1, textAlign: 'center' }}>
            <b style={{ display: 'block', fontSize: 20, fontWeight: 800, lineHeight: 1.2 }}>{WEEKDAY_LABEL[wd]}</b>
            {first && summaries[wd] && (
              <span style={{ fontSize: 11.5, color: C.ink3 }}>
                숙제 <em style={{ fontStyle: 'normal', color: '#7A5A00', fontWeight: 700 }}>{summaries[wd].homeworkMinutes}분</em>
              </span>
            )}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: GAP, flexShrink: 0 }}>
        <div style={{ position: 'relative', width: AXIS, height: H, flexShrink: 0 }}>
          {hours.map((m) => (
            <span key={m} className="tabular-nums" style={{ position: 'absolute', right: 4, top: y(m), transform: 'translateY(-50%)', fontSize: 11.5, color: C.ink3 }}>
              {hourLabel(m)}
            </span>
          ))}
        </div>
        {KID_WEEKDAYS.map((wd) => (
          <div key={wd} style={{ position: 'relative', flex: 1, height: H, border: `1px solid #E6DFD4`, borderRadius: 10, background: '#fff', overflow: 'hidden' }}>
            {hours.filter((m) => m > from && m < to).map((m) => (
              <div key={m} style={{ position: 'absolute', left: 0, right: 0, top: y(m), borderTop: '1px solid #F1ECE4' }} />
            ))}
            {travel
              .filter((t) => t.weekday === wd)
              .map((t) => {
                const s = Math.max(from, toMinutes(t.startTime));
                const e = Math.min(to, toMinutes(t.endTime));
                if (e <= s) return null;
                const h = y(e) - y(s) - 2;
                return (
                  <div key={`${t.ownerId}-${t.side}`} style={{ position: 'absolute', left: 2, right: 2, top: y(s) + 1, height: h, borderRadius: 6, border: '1px dashed #CFC6BA', color: C.ink3, fontSize: Math.min(10, h * 0.8), display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', whiteSpace: 'nowrap', boxSizing: 'border-box' }}>
                    이동
                  </div>
                );
              })}
            {blocks
              .filter((g) => g.weekday === wd)
              .map((g) => {
                const s = Math.max(from, toMinutes(g.startTime));
                const e = Math.min(to, toMinutes(g.endTime));
                if (e <= s) return null;
                const h = y(e) - y(s) - 2;
                return (
                  <div key={g.id} style={{ position: 'absolute', left: 2, right: 2, top: y(s) + 1, height: h }}>
                    <PosterBlock g={g} height={h} hideOverflow={overflow} m={M} />
                  </div>
                );
              })}
          </div>
        ))}
      </div>

      {last && <WeekendBoard cards={weekend} sizes={WEEKEND_PRINT} poster />}

      {last && (
        <div style={{ marginTop: 'auto', paddingTop: 8, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 12px', fontSize: 11.5, color: C.ink2 }}>
          {legend.map((l) => (
            <span key={l.name}>
              <i style={{ display: 'inline-block', width: 11, height: 11, borderRadius: 3, verticalAlign: -1, marginRight: 4, boxSizing: 'border-box', ...(l.bg ? { background: l.bg, border: '1px solid rgba(0,0,0,.12)' } : { border: '1px dashed #999', background: '#fff' }) }} />
              {l.name}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
