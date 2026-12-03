// 저장 이미지의 블록 한 칸 — "하린이가 보는 그림" 전용 규칙(docs/harin/DESIGN.md 이미지 저장, 시안 v4 ④).
// 앱 화면과 달리: 칸 아이콘 36px·투명도 없음(오른쪽 위), 숙제 줄은 `이름 …… N분`(단위까지, 줄마다 흰 바탕), 글자 크게·굵게.
// 이름이 아이콘과 겹치면 숨기지 않고 이름 쪽을 줄인다. 짧은 블록도 한 줄(이름 + 시작 시각 + 아이콘).
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { IMAGE_METRICS, blockNeedM, oneLineNeedM, timeParts, visibleItemsM, type PosterMetrics } from '../../engine/harin/index.ts';
import { Fit, type GridBlockBase } from './BlockBox.tsx';

/** 이미지 블록 바깥 상자(반지름 14, 테두리 2px ink 25%, 안쪽 여백 5px 9px) */
export const posterSurface = (g: GridBlockBase, m: PosterMetrics = IMAGE_METRICS): CSSProperties => ({
  background: g.palette.bg,
  color: g.palette.inkStrong,
  border: `${m.border}px solid color-mix(in srgb, ${g.palette.ink} 25%, transparent)`,
  borderRadius: m.radius,
  padding: `${m.padY}px ${m.padX}px`,
  boxSizing: 'border-box',
  overflow: 'hidden',
  lineHeight: 1.2,
});

/** 숙제 한 줄: 이름 왼쪽 + "N분" 오른쪽. 칸 폭보다 길면 그 줄만 살짝 줄인다(최소 75%) */
function PosterItem({ name, minutes, m }: { name: string; minutes: number | null; m: PosterMetrics }) {
  const F = m.font;
  const box = useRef<HTMLLIElement | null>(null);
  const a = useRef<HTMLSpanElement | null>(null);
  const b = useRef<HTMLSpanElement | null>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !a.current) return;
    const run = () => {
      const natural = (a.current!.offsetWidth + (b.current?.offsetWidth ?? 0)) / k + 8;
      const avail = el.clientWidth - m.itemPadX * 2;
      const next = natural > avail ? Math.max(0.75, avail / natural) : 1;
      if (Math.abs(next - k) > 0.005) setK(next);
    };
    run();
    void document.fonts?.ready.then(run);
  });
  return (
    <li
      ref={box}
      data-line="item"
      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap', overflow: 'hidden', marginTop: m.itemGap, padding: `0 ${m.itemPadX}px`, background: 'rgba(255,255,255,.6)', borderRadius: m.itemRadius, lineHeight: 1.25, fontWeight: 700, letterSpacing: '-0.03em', fontSize: F.item * k }}
    >
      <span ref={a} style={{ flex: 'none' }}>
        {name}
      </span>
      {minutes ? (
        <small ref={b} style={{ flex: 'none', fontSize: F.min * k, fontWeight: 800, letterSpacing: '-0.01em' }}>
          {minutes}분
        </small>
      ) : null}
    </li>
  );
}

/** 짧은 블록 한 줄: 이름 + 시작 시각 …… 아이콘(28px). 폭을 재서 안 들어가면 이름을 줄이고, 그래도 안 되면 아이콘 → 시각 순으로 뺀다 */
function PosterOneLine({ g, m }: { g: GridBlockBase; m: PosterMetrics }) {
  const F = m.font;
  const time = timeParts(g.startTime, g.startTime).short.replace('~', '');
  const box = useRef<HTMLDivElement | null>(null);
  const pn = useRef<HTMLSpanElement | null>(null);
  const pt = useRef<HTMLSpanElement | null>(null);
  const [st, setSt] = useState({ k: 1, time: true, icon: Boolean(g.icon) });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !pn.current || !pt.current) return;
    const run = () => {
      const avail = el.clientWidth;
      const nw = pn.current!.offsetWidth;
      const tw = pt.current!.offsetWidth;
      const iw = F.oneIcon + 5;
      const all = nw + 5 + tw + iw;
      let next = { k: 1, time: true, icon: Boolean(g.icon) };
      if (!g.icon || all <= avail) next = { k: 1, time: true, icon: Boolean(g.icon) };
      else if (all * 0.85 <= avail) next = { k: Math.max(0.8, avail / all) * 0.98, time: true, icon: true };
      else if (nw + 5 + tw <= avail) next = { k: 1, time: true, icon: false };
      else if (nw <= avail) next = { k: 1, time: false, icon: false };
      else next = { k: Math.max(0.8, avail / nw), time: false, icon: false };
      setSt((p) => (p.k === next.k && p.time === next.time && p.icon === next.icon ? p : next));
    };
    run();
    void document.fonts?.ready.then(run);
  }, [g.look.shortName, time, g.icon]);
  const sc = st.k;
  return (
    <div ref={box} data-line="one" style={{ display: 'flex', alignItems: 'center', gap: 5, height: '100%', whiteSpace: 'nowrap', overflow: 'hidden' }}>
      <span style={{ fontSize: F.oneName * sc, fontWeight: 800, letterSpacing: '-0.03em', flex: 'none' }}>{g.look.shortName}</span>
      {st.time && <span className="tabular-nums" style={{ fontSize: F.oneTime * sc, fontWeight: 600, flex: 'none' }}>{time}</span>}
      {st.icon && g.icon && <span aria-hidden style={{ fontSize: F.oneIcon, lineHeight: 1, marginLeft: 'auto', flex: 'none' }}>{g.icon}</span>}
      <span ref={pn} aria-hidden style={{ position: 'absolute', visibility: 'hidden', fontSize: F.oneName, fontWeight: 800, letterSpacing: '-0.03em' }}>{g.look.shortName}</span>
      <span ref={pt} aria-hidden className="tabular-nums" style={{ position: 'absolute', visibility: 'hidden', fontSize: F.oneTime, fontWeight: 600 }}>{time}</span>
    </div>
  );
}

/** 이미지 블록. height = 칸 높이(px). hideOverflow = 2400을 넘겨 줄인 이미지(그때만 "+N개 더") */
export function PosterBlock({ g, height, hideOverflow, m = IMAGE_METRICS }: { g: GridBlockBase; height: number; hideOverflow: boolean; m?: PosterMetrics }) {
  const F = m.font;
  const full = height >= blockNeedM(m, 0);
  const one = !full && height >= oneLineNeedM(m);
  const { full: timeFull } = timeParts(g.startTime, g.endTime);
  const vis = hideOverflow && full ? visibleItemsM(m, height, g.items.length) : { shown: g.items.length, more: 0 };
  const shown = g.items.slice(0, vis.shown);
  const more = vis.more;
  return (
    <div data-poster-block={g.id} style={{ ...posterSurface(g, m), position: 'relative', height: '100%' }}>
      {one ? (
        <PosterOneLine g={g} m={m} />
      ) : full ? (
        <>
          {g.icon && (
            <span aria-hidden style={{ position: 'absolute', right: m.iconRight, top: m.iconTop, fontSize: F.icon, lineHeight: 1 }}>
              {g.icon}
            </span>
          )}
          <Fit line="name" size={F.name} weight={800} className="tracking-[-0.03em]" style={{ marginRight: g.icon ? F.icon + 4 : 0 }}>
            {g.look.shortName}
          </Fit>
          <Fit line="time" size={F.time} weight={600} className="tabular-nums">
            {timeFull}
          </Fit>
          {shown.length > 0 && (
            <ul style={{ listStyle: 'none', margin: `${m.ulMargin}px 0 0`, padding: 0 }}>
              {shown.map((it) => (
                <PosterItem key={it.id} name={it.name} minutes={it.minutes} m={m} />
              ))}
            </ul>
          )}
          {more > 0 && (
            <div data-line="more" style={{ fontSize: F.min, fontWeight: 800, marginTop: 2 }}>
              +{more}개 더
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
