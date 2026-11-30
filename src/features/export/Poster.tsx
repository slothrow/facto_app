// 학부모 배포용 두 달 안내 달력(SPEC 9장·14장). 확정 시안 `docs/design/notice_mockups_v5.html`(5차, A안)과 같은 값으로 그린다.
// 항상 정사각형 1080×1080, 두 달 나란히. 실제 크기로 그리고 미리보기에서는 축소한다. PNG는 이 DOM을 2배 해상도로 찍는다.
// 글자 크기는 시안 그대로(날짜 25·요일 21·주 18, 다른 수업월 회차 15). 자리가 모자라면 글자가 아니라 칸의 높이·여백만 줄인다.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react';
import { MAKEUP_COLOR, WEEK_COLORS } from '../../components/weekColors.ts';
import { monthOf, monthStart, weekdayOf } from '../../engine/dates.ts';
import { formatCellLabel } from '../../engine/label.ts';
import type { NoticeItems } from '../../engine/notice.ts';
import type { DayCell } from '../../engine/types.ts';
import { POSTER_HEIGHT, POSTER_WIDTH, pairOf } from './exportModel.ts';

/** 시안의 :root 값 */
export const BRAND = {
  main: '#F28C28',
  deep: '#1F3A8A',
  soft: '#FFF4E6',
};

const C = {
  ink: '#222222',
  sub: '#666666',
  line: '#EEEEEE',
  sun: '#E53935',
  sat: '#1E63D6',
  event: '#B45309',
  highlight: '#FFE8C2',
};

/** 로고 이미지(public/brand). 이미지 저장 전에 다 불러와졌는지 확인한다(imageExport.waitForImages) */
export const LOGO_SRC = '/brand/playfacto-logo.png';

const EN_MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** 시안의 글꼴은 Noto Sans KR. 앱에 들어 있는 Pretendard로 같은 크기·굵기를 쓴다(최대 굵기 800) */
const FONT = "'Pretendard', 'Noto Sans KR', sans-serif";
/** 시안의 줄 높이(Noto Sans KR 보통 ≈ 1.45) */
const LH = 1.45;

/** 칸 높이가 모자랄 때 단계별로 줄이는 여백 값(글자 크기는 그대로) */
const TIGHT = [
  { dateLh: LH, labMargin: 5, labPad: 4, labPadLong: 5, holMargin: 8, padTop: 6 },
  { dateLh: 1.2, labMargin: 3, labPad: 3, labPadLong: 3, holMargin: 4, padTop: 4 },
  { dateLh: 1.05, labMargin: 2, labPad: 2, labPadLong: 2, holMargin: 2, padTop: 2 },
  { dateLh: 1, labMargin: 1, labPad: 1, labPadLong: 1, holMargin: 1, padTop: 1 },
];

export interface PosterProps {
  academyName: string;
  slogan: string;
  title: string;
  highlight: string;
  notice: NoticeItems;
  startMonth: string;
  days: DayCell[];
  /** 날짜별로 보여줄 행사 이름 */
  events: Map<string, string[]>;
  /** 내용이 자리를 넘치면 true */
  onOverflow?: (overflow: boolean) => void;
  ref?: Ref<HTMLDivElement>;
}

/** 제목에서 "수업 안내" 앞부분(월 이름)을 강조한다. 못 찾으면 전체를 그대로 */
export function splitTitle(title: string): { lead: string; rest: string } {
  const i = title.indexOf('수업');
  if (i <= 0) return { lead: '', rest: title };
  return { lead: title.slice(0, i).trim(), rest: title.slice(i) };
}

export function Poster(props: PosterProps) {
  const { academyName, slogan, title, highlight, notice, startMonth, days, events, onOverflow, ref } = props;
  const months = pairOf(startMonth);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // 입력이 바뀌면 여백 단계를 처음(시안 그대로)부터 다시 맞춘다
  const sig = useMemo(() => JSON.stringify([startMonth, title, highlight, notice, slogan, academyName, days.length, [...events]]), [startMonth, title, highlight, notice, slogan, academyName, days.length, events]);
  const [tightState, setTight] = useState({ sig: '', level: 0 });
  const level = tightState.sig === sig ? tightState.level : 0;
  const T = TIGHT[level];

  // 넘침 검사: 날짜 칸·달 블록·안내 상자·이미지 전체 중 자리보다 큰 것이 있으면 칸 여백을 한 단계 줄여 다시 그린다.
  // 끝까지 줄여도 넘치면 화면에 경고(onOverflow)
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const boxes = [el, ...el.querySelectorAll<HTMLElement>('[data-fit]')];
    const over = boxes.some((b) => b.scrollHeight > b.clientHeight + 1);
    if (over && level < TIGHT.length - 1) {
      setTight({ sig, level: level + 1 });
      return;
    }
    onOverflow?.(over);
  });

  const setRefs = (el: HTMLDivElement | null) => {
    rootRef.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
  };

  const weeksOf = (ym: string) => Math.ceil((weekdayOf(monthStart(ym)) + days.filter((d) => monthOf(d.date) === ym).length) / 7);
  const rows = Math.max(...months.map(weeksOf));
  const shortName = academyName.replace(/^플레이팩토\s*/, '').trim() || academyName;
  const { lead, rest } = splitTitle(title);

  return (
    <div
      ref={setRefs}
      style={{
        width: POSTER_WIDTH,
        height: POSTER_HEIGHT,
        background: BRAND.soft,
        color: C.ink,
        fontFamily: FONT,
        padding: '30px 40px 22px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        lineHeight: LH,
      }}
    >
      {/* 로고 + 공부방 이름 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: BRAND.deep, flex: '0 0 auto' }}>
        <img src={LOGO_SRC} alt="PlayFACTO" style={{ height: 48, width: 'auto', display: 'block' }} />
        <b style={{ fontSize: 24, fontWeight: 700 }}>{shortName}</b>
      </div>

      {/* 제목 */}
      <div style={{ fontSize: 58, fontWeight: 800, textAlign: 'center', margin: '2px 0 12px', letterSpacing: -1, flex: '0 0 auto' }}>
        {lead && <span style={{ color: BRAND.main }}>{lead}</span>}
        {lead ? ' ' : ''}
        {rest}
      </div>

      {/* 강조 안내(있을 때만) */}
      {highlight.trim() && (
        <div
          data-fit
          style={{
            background: C.highlight,
            borderLeft: `8px solid ${BRAND.main}`,
            borderRadius: 12,
            padding: '6px 18px',
            margin: '0 0 12px',
            fontSize: 22,
            fontWeight: 700,
            lineHeight: 1.35,
            whiteSpace: 'pre-wrap',
            flex: '0 0 auto',
          }}
        >
          {highlight.trim()}
        </div>
      )}

      {/* 두 달 달력: 남는 높이를 꽉 채운다 */}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
        {months.map((ym) => (
          <MonthGrid key={ym} ym={ym} days={days} events={events} rows={rows} T={T} />
        ))}
      </div>

      {/* 보강·결제 안내 상자 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginTop: 14, flex: '0 0 auto' }}>
        <NoteBox emoji="🔁" title="보강 안내" items={notice.makeup} color={BRAND.main} />
        <NoteBox emoji="💳" title="결제 안내" items={notice.payment} color={BRAND.deep} />
      </div>

      {/* 슬로건 */}
      {slogan.trim() && (
        <div style={{ textAlign: 'center', marginTop: 12, fontSize: 22, fontWeight: 700, color: BRAND.deep, flex: '0 0 auto' }}>{slogan.trim()}</div>
      )}
    </div>
  );
}

function NoteBox({ emoji, title, items, color }: { emoji: string; title: string; items: string[]; color: string }) {
  return (
    <div data-fit style={{ background: '#fff', borderRadius: 14, padding: '14px 18px', borderTop: `8px solid ${color}`, minWidth: 0 }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 27, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, lineHeight: LH }}>
        <span>{emoji}</span>
        <span>{title}</span>
      </h3>
      {items.length === 0 ? (
        <div style={{ fontSize: 23, color: C.sub }}>안내할 내용이 없어요.</div>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 22, fontSize: 23, lineHeight: LH, fontWeight: 500, listStyleType: 'disc' }}>
          {items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Tight = (typeof TIGHT)[number];

function MonthGrid({ ym, days, events, rows, T }: { ym: string; days: DayCell[]; events: Map<string, string[]>; rows: number; T: Tight }) {
  const monthDays = days.filter((d) => monthOf(d.date) === ym);
  const lead = weekdayOf(monthStart(ym));
  const cells: (DayCell | null)[] = [...Array(lead).fill(null), ...monthDays];
  // 이 달의 주 수까지만 채운다(행 높이는 두 달 중 많은 쪽 기준으로 같게 둔다. 시안의 5주 달도 아래가 비어 보인다)
  while (cells.length % 7 !== 0) cells.push(null);
  const headColor = (i: number) => (i === 0 ? C.sun : i === 6 ? C.sat : C.sub);
  const m = Number(ym.slice(5));

  return (
    <div data-fit style={{ background: '#fff', borderRadius: 14, padding: '12px 12px 6px', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ margin: '0 0 2px 6px', fontSize: 38, fontWeight: 800, color: BRAND.deep, lineHeight: LH }}>
        {m}월<small style={{ fontSize: 17, color: C.sub, marginLeft: 6, fontWeight: 500 }}>{EN_MONTH[m - 1]}</small>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {WEEKDAYS.map((h, i) => (
          <div key={h} style={{ textAlign: 'center', fontSize: 21, fontWeight: 700, padding: '6px 0', color: headColor(i) }}>
            {h}
          </div>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {cells.map((c, i) => (c ? <PosterCell key={c.date} cell={c} ym={ym} events={events.get(c.date) ?? []} T={T} /> : <div key={`b${i}`} style={{ borderTop: `1px solid ${C.line}` }} />))}
      </div>
    </div>
  );
}

function PosterCell({ cell, ym, events, T }: { cell: DayCell; ym: string; events: string[]; T: Tight }) {
  const red = cell.weekday === 0 || cell.status === 'holiday' || !!cell.holidayName;
  const dateColor = red ? C.sun : cell.weekday === 6 ? C.sat : C.ink;

  const band = (() => {
    if (cell.status === 'session' && cell.session) {
      const label = formatCellLabel(cell.session, ym);
      return <Band bg={WEEK_COLORS[cell.session.weekNo]} fg={C.ink} text={label} long={label.length > 3} T={T} />;
    }
    if (cell.status === 'makeup') return <Band bg={MAKEUP_COLOR} fg="#fff" text="보강" long={false} T={T} />;
    return null;
  })();

  return (
    <div data-fit style={{ borderTop: `1px solid ${C.line}`, padding: `${T.padTop}px 4px 0`, textAlign: 'center', minWidth: 0, minHeight: 0, overflow: 'hidden', boxSizing: 'border-box' }}>
      <span style={{ display: 'block', fontSize: 25, fontWeight: 700, lineHeight: T.dateLh, color: dateColor }}>{Number(cell.date.slice(8))}</span>
      {cell.holidayName ? <FitText color={C.sun} margin={T.holMargin}>{shortHoliday(cell.holidayName)}</FitText> : cell.closureLabel ? <FitText color={C.sub} margin={T.holMargin}>{cell.closureLabel}</FitText> : null}
      {events.map((e) => <EventText key={e}>{shortEvent(e)}</EventText>)}
      {band}
    </div>
  );
}

/** 주차·보강 띠(시안 .lab). 한 줄, 칸 밖으로 안 나감. 4글자 이상(다른 수업월 회차 "2월 1주")은 15px(시안 .lab.long) */
function Band({ bg, fg, text, long, T }: { bg: string; fg: string; text: string; long: boolean; T: Tight }) {
  return (
    <span
      style={{
        display: 'block',
        marginTop: T.labMargin,
        background: bg,
        color: fg,
        borderRadius: 7,
        padding: `${long ? T.labPadLong : T.labPad}px 0`,
        fontSize: long ? 15 : 18,
        fontWeight: 700,
        lineHeight: LH,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        letterSpacing: long ? -0.8 : -0.5,
      }}
    >
      {text}
    </span>
  );
}

/** 칸에 한 줄로 들어가게 줄여 쓰는 공휴일 이름(시안: "대체휴일", "설 연휴") */
export function shortHoliday(name: string): string {
  return name.replace(/\s*\(.*?\)/g, '').replace('대체공휴일', '대체휴일').replace('설날 연휴', '설 연휴');
}

/** 행사 이름에서 연도·지역("2026 수원")을 빼 칸에 들어가게 줄여 쓴다. 예: "플레이팩토 보드게임 페스티벌" */
export function shortEvent(name: string): string {
  const t = name.replace(/^\s*\d{4}\s*/, '').replace(/^수원\s*/, '').trim();
  return t || name;
}

/** 폰의 좁은 수업 달력 칸용: 연도·지역에 더해 "보드게임"도 빼서 두 줄(5글자씩)에 들어가게 한다. 예: "플레이팩토 페스티벌" */
export function compactEvent(name: string): string {
  const t = shortEvent(name).replace(/보드게임\s*/g, '').trim();
  return t || shortEvent(name);
}

/** 행사 이름: 잘리지 않게 여러 줄로 나눠 쓴다(띄어쓰기에서 줄바꿈, 한 줄 약 5글자, 13px) */
function EventText({ children }: { children: string }) {
  return (
    <span style={{ display: 'block', marginTop: 3, color: C.event, fontSize: 13, fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.8, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
      {children}
    </span>
  );
}

/** 공휴일·휴원·행사 이름(시안 .lhol): 15px 한 줄. 칸보다 길면 글자 간격만 줄인다(글자 크기는 그대로) */
function FitText({ color, margin, children }: { color: string; margin: number; children: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.letterSpacing = '-0.8px';
    const over = el.scrollWidth - el.clientWidth;
    if (over > 0) {
      const spacing = Math.max(-1.6, -0.8 - over / Math.max(1, [...children].length) - 0.05);
      el.style.letterSpacing = `${spacing}px`;
    }
  });
  const style: CSSProperties = { display: 'block', marginTop: margin, color, fontSize: 15, fontWeight: 700, lineHeight: LH, whiteSpace: 'nowrap', overflow: 'hidden', letterSpacing: -0.8 };
  return (
    <span ref={ref} style={style}>
      {children}
    </span>
  );
}
