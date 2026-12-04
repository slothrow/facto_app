// 체험/보강 달력(시안 v9): 월~토 6칸 같은 폭, 앞·뒤 달 날짜도 채움(평평한 회색), 공휴일 빨강, 체험 글 3줄, 토요 보강 3줄 칸.
import { shortTime } from '../../engine/classTime.ts';
import { WEEK_COLORS } from '../../components/weekColors.ts';
import { CELL_HEIGHT, LINE, compactTrialTime, type PlanCell, type PlanGrid } from './planModel.ts';

const HEADERS = ['월', '화', '수', '목', '금', '토'];

export function MonthCalendar({ grid, wide, onSelect }: { grid: PlanGrid; wide: boolean; onSelect: (date: string) => void }) {
  return (
    <div className="overflow-hidden rounded-box border border-line bg-surface">
      <div className="grid grid-cols-6 border-b border-line2 py-1.5 text-center text-[12px] font-bold">
        {HEADERS.map((h, i) => (
          <span key={h} className={i === 5 ? 'text-sat' : 'text-ink3'}>
            {h}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-6">
        {grid.weeks.flat().map((c, i) => (
          <Cell key={c.date} cell={c} first={i % 6 === 0} wide={wide} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}

/** 줄 단위로만 자르는 글자(반쯤 잘린 글자가 없다). lines줄 + 칩 여백만큼만 높이를 준다 */
const clampStyle = (lines: number, chrome = 0): React.CSSProperties => ({
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: lines,
  overflow: 'hidden',
  maxHeight: lines * LINE + chrome,
});

function Cell({ cell, first, wide, onSelect }: { cell: PlanCell; first: boolean; wide: boolean; onSelect: (date: string) => void }) {
  const red = Boolean(cell.holiday) && !cell.adjacent;
  const dateColor = cell.adjacent ? 'text-ink2' : red ? 'text-danger' : cell.weekday === 6 ? 'text-sat' : 'text-ink';
  const L = cell.layout;
  const multi = cell.trials.length >= 2;
  const trialChips = cell.trials.slice(0, L.trialLines.length).map((t, i) => (
    // 바깥 칩이 여백(위아래 2px)을 갖고, 안쪽 글자만 줄 수로 자른다(여백 안에 다음 줄이 비치지 않게)
    <span key={i} className={`mt-[2px] block rounded-md bg-trial py-[2px] ${multi ? "px-[3px]" : "px-1"}`}>
      {multi ? (
        // 체험이 여러 개면 칩마다 한 줄: 이름 앞글자까지 보이게 줄바꿈 없이 말줄임("7시 이서…", "6:30 윤서…")
        <span className="block overflow-hidden text-[10.5px] leading-[13px] font-bold tracking-[-0.6px] text-ellipsis whitespace-nowrap text-trial-ink">{compactTrialTime(t)}</span>
      ) : (
        <span className="text-[10.5px] leading-[13px] font-bold break-keep text-trial-ink [overflow-wrap:anywhere]" style={clampStyle(L.trialLines[i])}>
          {t}
        </span>
      )}
    </span>
  ));
  const moreChip = L.showMore && L.more > 0 && (
    <span className="mt-[2px] block rounded-md bg-trial px-1 py-[2px] text-[10.5px] leading-[13px] font-extrabold text-trial-ink">+{L.more}</span>
  );
  return (
    <button
      type="button"
      onClick={() => onSelect(cell.date)}
      aria-label={`${cell.date}${cell.isToday ? ' 오늘' : ''}`}
      aria-current={cell.isToday ? 'date' : undefined}
      data-date={cell.date}
      style={{ height: wide ? CELL_HEIGHT.pc : CELL_HEIGHT.phone }}
      className={`relative flex min-w-0 flex-col overflow-hidden border-t border-line2 p-1 text-left ${first ? '' : 'border-l'} ${cell.adjacent ? 'bg-adj' : 'bg-surface hover:bg-hover'}`}
    >
      <span className={`flex h-5 shrink-0 items-center font-bold ${cell.adjacent ? 'text-[11px] font-semibold' : 'text-[12.5px]'} ${dateColor}`}>
        {cell.isToday && !cell.adjacent ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pri text-[11.5px] text-white">{cell.label}</span>
        ) : (
          cell.label
        )}
      </span>

      {cell.holiday && (
        <span className="block text-[10.5px] leading-[13px] font-bold text-danger" style={clampStyle(L.holidayLines)}>
          {cell.holiday.name}
        </span>
      )}
      {cell.holiday?.teaches && !cell.adjacent && <span className="block text-[10.5px] leading-[13px] font-extrabold text-ok">수업</span>}

      {cell.weekNo && (!cell.holiday || cell.holiday.teaches) && (
        <span className={`my-1 block h-[5px] shrink-0 rounded-[3px] ${cell.adjacent ? 'opacity-40' : ''}`} style={{ background: WEEK_COLORS[cell.weekNo] }} />
      )}

      {cell.closure && (
        <span className="mt-[2px] block rounded-md bg-seg px-1 py-[2px]">
          <span className="text-[10.5px] leading-[13px] font-bold text-ink2 [word-break:keep-all]" style={clampStyle(1)}>
            {cell.closure}
          </span>
        </span>
      )}
      {cell.skipped && <span className="mt-[2px] block text-[10.5px] leading-[13px] font-bold text-ink2">휴강</span>}

      {cell.events.map((e) => (
        <span key={e} className="mt-[2px] text-[10.5px] leading-[13px] font-bold whitespace-pre-line text-[#7A4A00] [word-break:keep-all]" style={clampStyle(L.eventLines)}>
          {e}
        </span>
      ))}

      {/* 보강 먼저, 남은 높이에 체험 */}
      {cell.makeup && <MakeupMark summary={cell.makeup} />}
      {trialChips}
      {moreChip}
    </button>
  );
}

/** 토요 보강: 예약이 없으면 "보강데이" 한 줄, 있으면 "보강데이" + [시작 / 끝 2줄 | 오른쪽 띠 인원] */
function MakeupMark({ summary }: { summary: NonNullable<PlanCell['makeup']> }) {
  return (
    <>
      <span className="mt-[2px] block text-center text-[10.5px] leading-[13px] font-extrabold text-mk-ink">보강데이</span>
      {summary.range && (
        <span className="mt-px flex overflow-hidden rounded-md bg-mk text-mk-ink">
          <span className="flex flex-1 flex-col items-center py-[4px] text-[10.5px] leading-[13px] font-extrabold">
            <span className="block">{shortTime(summary.range[0])}</span>
            
            <span className="block">{shortTime(summary.range[1])}</span>
          </span>
          <span className="flex w-[17px] items-center justify-center bg-[rgba(143,42,34,.08)] text-[11px] font-black">{summary.people}</span>
        </span>
      )}
    </>
  );
}

export function PlanLegend() {
  const w = (n: 1 | 2 | 3 | 4) => (
    <span key={n} className="inline-flex items-center">
      <i className="mr-1 inline-block h-[11px] w-[11px] rounded-[3px]" style={{ background: WEEK_COLORS[n] }} />
      {n}주
    </span>
  );
  return (
    <div className="mx-0.5 mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink2">
      {([1, 2, 3, 4] as const).map(w)}
      <span className="inline-flex items-center">
        <i className="mr-1 inline-block h-[11px] w-[11px] rounded-[3px] bg-trial" />
        체험
      </span>
      <span className="inline-flex items-center">
        <i className="mr-1 inline-block h-[11px] w-[11px] rounded-[3px] bg-mk" />
        보강
      </span>
    </div>
  );
}
