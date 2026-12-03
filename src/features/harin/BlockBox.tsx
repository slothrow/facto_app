// 시간표 블록 한 칸의 안쪽(앱 화면·설정 미리보기 공용). docs/harin/DESIGN.md 블록 규칙:
// 줄마다 한 줄(nowrap): 이름(5자) → 시간 → 숙제(짧은 이름 4자 + 분). 글자 앞 아이콘 없음. 칸 아이콘은 오른쪽 아래에 은은하게.
// 높이에 안 들어가는 숙제는 "+N개 더". 30분 이하 짧은 블록은 한 줄(이름 + 시작 시각). 글자는 진한 색(inkStrong), 투명도 없음.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BLOCK_PAD_Y, ICON_MIN_HEIGHT, LINE_RATIO, planBlockText, timeParts, type BlockFont, type BlockLook } from '../../engine/harin/index.ts';
import { blockBorder, type Palette } from './harinTheme.ts';

export interface GridItem {
  id: string;
  /** 칸에 보이는 짧은 이름(4자) */
  name: string;
  minutes: number | null;
}

export interface GridBlockBase {
  id: string;
  startTime: string;
  endTime: string;
  look: BlockLook;
  palette: Palette;
  /** 칸 아이콘(학원 아이콘 또는 종류 아이콘) */
  icon: string;
  items: GridItem[];
}

const oneLine: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', lineHeight: LINE_RATIO };

/** 한 줄 글자: 칸 폭보다 길면 그만큼만 글자를 줄여서 한 줄로 둔다(최소 80%) */
export function Fit({ size, weight, className, children, line, style }: { size: number; weight?: number; className?: string; children: ReactNode; line: string; style?: CSSProperties }) {
  const box = useRef<HTMLDivElement | null>(null);
  const inner = useRef<HTMLSpanElement | null>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const b = box.current;
    const i = inner.current;
    if (!b || !i) return;
    const run = () => {
      const natural = i.offsetWidth / k;
      const next = natural > 0 && natural > b.clientWidth ? Math.max(0.8, b.clientWidth / natural) : 1;
      if (Math.abs(next - k) > 0.005) setK(next);
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(b);
    void document.fonts?.ready.then(run);
    return () => ro.disconnect();
  });
  return (
    <div ref={box} data-line={line} className={className} style={{ ...oneLine, fontSize: size, fontWeight: weight, ...style }}>
      <span ref={inner} style={{ display: 'inline-block', fontSize: `${k * 100}%` }}>
        {children}
      </span>
    </div>
  );
}

export function BlockBox({
  g,
  height,
  font,
  iconPx,
  iconMinH = ICON_MIN_HEIGHT,
  narrow,
  smallIcon = false,
}: {
  g: GridBlockBase;
  /** 블록 높이(px) */
  height: number;
  font: BlockFont;
  iconPx: number;
  /** 이 높이(px)보다 낮은 블록은 칸 아이콘을 숨긴다 */
  iconMinH?: number;
  /** 폰 모양(숙제 이름 바로 뒤에 작은 분 숫자). 아니면 PC 모양(분을 오른쪽 정렬) */
  narrow: boolean;
  /** 짧은 블록(한 줄)에도 줄 끝에 작은 아이콘(PC·태블릿). 폰은 자리가 없어 끈다 */
  smallIcon?: boolean;
}) {
  const plan = planBlockText({ heightPx: height, font, itemCount: g.items.length });
  const shown = g.items.slice(0, plan.fit);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [iconOn, setIconOn] = useState(false);

  // 칸 아이콘: 높이가 모자라거나 글자와 겹치면 숨긴다(실제 글자 위치를 재서 판단)
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || plan.mode !== 'full') return;
    const decide = () => {
      if (height < iconMinH) return setIconOn(false);
      const r = root.getBoundingClientRect();
      const ic = { left: r.right - 2 - iconPx * 1.1, top: r.bottom - 1 - iconPx * 1.1, right: r.right - 2, bottom: r.bottom - 1 };
      const hit = Array.from(root.querySelectorAll<HTMLElement>('[data-line] > span, [data-line] > small')).some((el) => {
        const t = el.getBoundingClientRect();
        return t.right > ic.left && t.left < ic.right && t.bottom > ic.top && t.top < ic.bottom;
      });
      setIconOn(!hit);
    };
    decide();
    void document.fonts?.ready.then(decide);
  });

  if (plan.mode === 'none') return <div ref={rootRef} aria-hidden style={{ height: '100%' }} />;
  if (plan.mode === 'one') {
    return (
      <div ref={rootRef} style={{ position: 'relative', margin: `${-BLOCK_PAD_Y}px 0`, height: `calc(100% + ${BLOCK_PAD_Y * 2}px)` }}>
        <OneLine name={g.look.shortName} start={g.startTime} nameSize={font.name} timeSize={font.time} icon={smallIcon ? g.icon : ''} />
      </div>
    );
  }

  return (
    <div ref={rootRef} style={{ position: 'relative', height: '100%' }}>
      {iconOn && g.icon && (
        <span aria-hidden style={{ position: 'absolute', right: 2, bottom: 1, fontSize: iconPx, lineHeight: 1, opacity: 0.32, pointerEvents: 'none', filter: 'saturate(.8)' }}>
          {g.icon}
        </span>
      )}
      <Fit line="name" size={font.name} weight={700} className="tracking-[-0.03em]">
        {g.look.shortName}
      </Fit>
      {plan.showTime && <TimeLine start={g.startTime} end={g.endTime} size={font.time} />}
      {shown.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '2px 0 0', padding: 0 }}>
          {shown.map((it) =>
            narrow ? (
              <li key={it.id}>
                <Fit line="item" size={font.item} weight={600} className="tracking-[-0.03em]">
                  {it.name}
                  {it.minutes ? <small style={{ fontSize: font.min, marginLeft: 1, fontWeight: 700 }}>{it.minutes}</small> : null}
                </Fit>
              </li>
            ) : (
              <li key={it.id} data-line="item" style={{ ...oneLine, fontSize: font.item, fontWeight: 600, display: 'flex', justifyContent: 'space-between', gap: 4, alignItems: 'baseline' }}>
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'clip' }}>{it.name}</span>
                {it.minutes ? <small style={{ fontSize: font.min, fontWeight: 700, flexShrink: 0 }}>{it.minutes}분</small> : null}
              </li>
            ),
          )}
        </ul>
      )}
      {plan.more > 0 && (
        <div data-line="more" style={{ ...oneLine, fontSize: font.min, fontWeight: 700 }}>
          <span>+{plan.more}개 더</span>
        </div>
      )}
    </div>
  );
}

/** 시간 줄: 칸 폭에 "2:20~3:10"이 다 들어가면 전체, 실제로 넘칠 때만 "10:00~"(글자 폭을 재서 판단) */
function TimeLine({ start, end, size }: { start: string; end: string; size: number }) {
  const { full, short } = timeParts(start, end);
  const box = useRef<HTMLDivElement | null>(null);
  const probe = useRef<HTMLSpanElement | null>(null);
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const b = box.current;
    const p = probe.current;
    if (!b || !p) return;
    const run = () => setFits(p.offsetWidth <= b.clientWidth);
    run();
    const ro = new ResizeObserver(run);
    ro.observe(b);
    void document.fonts?.ready.then(run);
    return () => ro.disconnect();
  }, [full, size]);
  return (
    <div ref={box} data-line="time" className="tabular-nums" style={{ ...oneLine, fontSize: size, fontWeight: 500, position: 'relative' }}>
      <span>{fits ? full : short}</span>
      <span ref={probe} aria-hidden style={{ position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', left: 0, top: 0 }}>
        {full}
      </span>
    </div>
  );
}

/**
 * 짧은 블록(30분 이하) 한 줄: `이름 + 3px + 시작 시각`. 폭이 모자라면(글자 폭을 재서) 시작 시각을 빼고 이름만, 이름도 길면 Fit처럼 줄인다.
 * icon이 있으면(PC·태블릿) 줄 끝에 14px, 투명도 .6 — 글자와 겹치면 숨긴다.
 */
function OneLine({ name, start, nameSize, timeSize, icon }: { name: string; start: string; nameSize: number; timeSize: number; icon: string }) {
  const time = timeParts(start, start).short.replace('~', '');
  const box = useRef<HTMLDivElement | null>(null);
  const pName = useRef<HTMLSpanElement | null>(null);
  const pTime = useRef<HTMLSpanElement | null>(null);
  const [st, setSt] = useState({ k: 1, time: true, icon: Boolean(icon) });
  useLayoutEffect(() => {
    const b = box.current;
    const n = pName.current;
    const t = pTime.current;
    if (!b || !n || !t) return;
    const run = () => {
      const avail = b.clientWidth;
      const nw = n.offsetWidth;
      const tw = t.offsetWidth;
      const IC = 14 + 3;
      let next = { k: 1, time: false, icon: false };
      if (nw + 3 + tw + (icon ? IC : 0) <= avail) next = { k: 1, time: true, icon: Boolean(icon) };
      else if (nw + 3 + tw <= avail) next = { k: 1, time: true, icon: false };
      else if (nw <= avail) next = { k: 1, time: false, icon: false };
      else next = { k: Math.max(0.8, avail / nw), time: false, icon: false };
      setSt((p) => (p.k === next.k && p.time === next.time && p.icon === next.icon ? p : next));
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(b);
    void document.fonts?.ready.then(run);
    return () => ro.disconnect();
  }, [name, time, nameSize, timeSize, icon]);
  return (
    <div ref={box} data-line="one" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 3, height: '100%', whiteSpace: 'nowrap', overflow: 'hidden', lineHeight: LINE_RATIO }}>
      <span data-one-name style={{ fontSize: nameSize * st.k, fontWeight: 700, letterSpacing: '-0.03em', flexShrink: 0 }}>
        {name}
      </span>
      {st.time && (
        <span data-one-time className="tabular-nums" style={{ fontSize: timeSize, fontWeight: 600, flexShrink: 0 }}>
          {time}
        </span>
      )}
      {st.icon && icon && (
        <span aria-hidden style={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', fontSize: 14, lineHeight: 1, opacity: 0.6 }}>
          {icon}
        </span>
      )}
      <span ref={pName} aria-hidden style={{ position: 'absolute', visibility: 'hidden', fontSize: nameSize, fontWeight: 700, letterSpacing: '-0.03em', whiteSpace: 'nowrap' }}>
        {name}
      </span>
      <span ref={pTime} aria-hidden className="tabular-nums" style={{ position: 'absolute', visibility: 'hidden', fontSize: timeSize, fontWeight: 600, whiteSpace: 'nowrap' }}>
        {time}
      </span>
    </div>
  );
}

/** 블록 바깥 상자 모양(화면·이미지 공통). 글자는 같은 계열 진한 색(inkStrong), 테두리는 원래 ink 30% */
export const blockSurface = (p: Palette, radius: number, padX: number): CSSProperties => ({
  background: p.bg,
  color: p.inkStrong,
  border: blockBorder(p),
  borderRadius: radius,
  padding: `${BLOCK_PAD_Y}px ${padX}px`,
  boxSizing: 'border-box',
});
