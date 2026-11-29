// 학부모 배포용 두 달 안내 달력(SPEC 9장, 9단계 새 디자인 = 시안 5차 "A안").
// 항상 정사각형 1080×1080, 두 달 나란히. 실제 크기로 그리고 미리보기에서는 축소한다. PNG는 이 DOM을 2배 해상도로 찍는다.
// 칸이 좁아서 글자를 줄이지 않고, 다른 수업월 회차("2월 1주")와 긴 이름은 칸 안에서 줄을 바꿔 배치한다.
import { useLayoutEffect, useRef, type CSSProperties, type Ref } from 'react';
import { MAKEUP_COLOR, WEEK_COLORS } from '../../components/weekColors.ts';
import { monthOf, monthStart, weekdayOf } from '../../engine/dates.ts';
import type { DayCell } from '../../engine/types.ts';
import type { NoticeItems } from '../../engine/notice.ts';
import { POSTER_HEIGHT, POSTER_WIDTH, pairOf } from './exportModel.ts';

/** 로고에서 가져온 색(시안 5차). brandInk는 흰/연한 바탕 위 글자용으로 진하게 맞춘 주황(대비 4:1 이상) */
export const BRAND = {
  main: '#F28C28',
  deep: '#1F3A8A',
  soft: '#FFF4E6',
  ink: '#C0570A',
};

const C = {
  ink: '#222222',
  sub: '#666666',
  line: '#EEEEEE',
  red: '#E53935',
  blue: '#1E63D6',
  event: '#B45309',
  highlight: '#FFE8C2',
};

/** 로고 이미지(public/brand). 이미지 저장 전에 다 불러와졌는지 확인한다(imageExport.waitForImages) */
export const LOGO_SRC = '/brand/playfacto-logo.png';

const EN_MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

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

  // 넘침 검사: 이미지 전체, 달 블록, 안내 상자, 날짜 칸 안의 내용이 자리보다 크면 알려 준다
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || !onOverflow) return;
    const boxes = [el, ...el.querySelectorAll<HTMLElement>('[data-fit]')];
    onOverflow(boxes.some((b) => b.scrollHeight > b.clientHeight + 1));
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
        fontFamily: "'Pretendard', sans-serif",
        padding: '30px 40px 22px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        overflow: 'hidden',
        letterSpacing: '-0.01em',
      }}
    >
      {/* 1. 로고 + 공부방 이름 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: BRAND.deep, flex: '0 0 auto' }}>
        <img src={LOGO_SRC} alt="PlayFACTO" style={{ height: 48, width: 'auto', display: 'block' }} />
        <b style={{ fontSize: 24, fontWeight: 800 }}>{shortName}</b>
      </div>

      {/* 2. 제목 */}
      <div style={{ fontSize: 58, fontWeight: 800, textAlign: 'center', lineHeight: 1.1, letterSpacing: '-0.02em', flex: '0 0 auto' }}>
        {lead && <span style={{ color: BRAND.ink }}>{lead} </span>}
        {rest}
      </div>

      {/* 3. 강조 안내(있을 때만) */}
      {highlight.trim() && (
        <div
          data-fit
          style={{
            background: C.highlight,
            borderLeft: `8px solid ${BRAND.main}`,
            borderRadius: 12,
            padding: '8px 18px',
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

      {/* 4. 두 달 달력 */}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
        {months.map((ym) => (
          <MonthGrid key={ym} ym={ym} days={days} events={events} rows={rows} />
        ))}
      </div>

      {/* 5. 보강·결제 안내 상자 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, flex: '0 0 auto' }}>
        <NoteBox emoji="🔁" title="보강 안내" items={notice.makeup} color={BRAND.main} />
        <NoteBox emoji="💳" title="결제 안내" items={notice.payment} color={BRAND.deep} />
      </div>

      {/* 6. 슬로건 */}
      {slogan.trim() && (
        <div style={{ textAlign: 'center', fontSize: 22, fontWeight: 700, color: BRAND.deep, flex: '0 0 auto' }}>{slogan.trim()}</div>
      )}
    </div>
  );
}

function NoteBox({ emoji, title, items, color }: { emoji: string; title: string; items: string[]; color: string }) {
  return (
    <div data-fit style={{ background: '#fff', borderRadius: 14, padding: '12px 18px 12px', borderTop: `8px solid ${color}`, minWidth: 0 }}>
      <h3 style={{ margin: '0 0 6px', fontSize: 27, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, color: C.ink }}>
        <span>{emoji}</span>
        <span>{title}</span>
      </h3>
      {items.length === 0 ? (
        <div style={{ fontSize: 18, color: C.sub }}>안내할 내용이 없어요.</div>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 22, fontSize: 19, lineHeight: 1.36, fontWeight: 500 }}>
          {items.map((t, i) => (
            <li key={i} style={{ wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MonthGrid({ ym, days, events, rows }: { ym: string; days: DayCell[]; events: Map<string, string[]>; rows: number }) {
  const monthDays = days.filter((d) => monthOf(d.date) === ym);
  const lead = weekdayOf(monthStart(ym));
  const cells: (DayCell | null)[] = [...Array(lead).fill(null), ...monthDays];
  while (cells.length < rows * 7) cells.push(null);
  const headColor = (i: number) => (i === 0 ? C.red : i === 6 ? C.blue : C.sub);
  const m = Number(ym.slice(5));

  return (
    <div data-fit style={{ background: '#fff', borderRadius: 14, padding: '10px 12px 6px', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ margin: '0 0 2px 6px', lineHeight: 1.15 }}>
        <span style={{ fontSize: 38, fontWeight: 800, color: BRAND.deep }}>{m}월</span>
        <span style={{ fontSize: 17, color: C.sub, marginLeft: 8, fontWeight: 500 }}>{EN_MONTH[m - 1]}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', padding: '2px 0 4px' }}>
        {WEEKDAYS.map((h, i) => (
          <div key={h} style={{ textAlign: 'center', fontSize: 21, fontWeight: 700, color: headColor(i) }}>
            {h}
          </div>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {cells.map((c, i) =>
          c ? <PosterCell key={c.date} cell={c} ym={ym} events={events.get(c.date) ?? []} /> : <div key={`b${i}`} style={{ borderTop: `1px solid ${C.line}` }} />,
        )}
      </div>
    </div>
  );
}

function PosterCell({ cell, ym, events }: { cell: DayCell; ym: string; events: string[] }) {
  const red = cell.weekday === 0 || cell.status === 'holiday' || !!cell.holidayName;
  const dateColor = red ? C.red : cell.weekday === 6 ? C.blue : C.ink;

  const band = (() => {
    if (cell.status === 'session' && cell.session) {
      const bg = WEEK_COLORS[cell.session.weekNo];
      const cross = cell.session.courseMonth !== ym;
      // 다른 수업월: "2월 1주"를 칸 안에서 두 줄로(글자 크기는 그대로)
      if (cross) return <Band bg={bg} fg={C.ink} lines={[`${Number(cell.session.courseMonth.slice(5))}월`, `${cell.session.weekNo}주`]} />;
      return <Band bg={bg} fg={C.ink} lines={[`${cell.session.weekNo}주`]} />;
    }
    if (cell.status === 'makeup') return <Band bg={MAKEUP_COLOR} fg="#fff" lines={['보강']} />;
    return null;
  })();

  const note = cell.holidayName ? (
    <div style={noteStyle(C.red)}>{cell.holidayName}</div>
  ) : cell.closureLabel ? (
    <div style={noteStyle(C.sub)}>{cell.closureLabel}</div>
  ) : null;
  const eventNote = events.length ? <div style={noteStyle(C.event)}>● {events.join(', ')}</div> : null;

  return (
    <div data-fit style={{ borderTop: `1px solid ${C.line}`, padding: '4px 3px 2px', textAlign: 'center', minWidth: 0, minHeight: 0, overflow: 'hidden', boxSizing: 'border-box' }}>
      <span style={{ display: 'block', fontSize: 25, fontWeight: 700, lineHeight: 1.1, color: dateColor }}>{Number(cell.date.slice(8))}</span>
      {note}
      {eventNote}
      {band}
    </div>
  );
}

/** 주차·보강 띠. 글자는 날짜 숫자(25px)보다 작게(18px), 두 줄이 필요하면 칸 안에서 줄을 바꾼다 */
function Band({ bg, fg, lines }: { bg: string; fg: string; lines: string[] }) {
  return (
    <div
      style={{
        marginTop: 4,
        background: bg,
        color: fg,
        borderRadius: 7,
        padding: lines.length > 1 ? '2px 0' : '3px 0',
        fontSize: 18,
        fontWeight: 800,
        lineHeight: 1.08,
        letterSpacing: '-0.02em',
      }}
    >
      {lines.map((l) => (
        <div key={l} style={{ whiteSpace: 'nowrap' }}>
          {l}
        </div>
      ))}
    </div>
  );
}

// 공휴일·휴원·행사 이름: 글자를 줄이지 않고 글자 단위로 줄바꿈(최대 3줄)
const noteStyle = (color: string): CSSProperties => ({
  color,
  fontSize: 15,
  fontWeight: 700,
  lineHeight: 1.15,
  marginTop: 3,
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  wordBreak: 'break-all',
});
