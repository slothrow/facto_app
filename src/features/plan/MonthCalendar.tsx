// 체험/보강 달력(시안 v9): 월~토 6칸 같은 폭, 앞·뒤 달 날짜도 채움(평평한 회색), 공휴일 빨강, 체험 글 3줄, 토요 보강 3줄 칸.
import { shortTime } from '../../engine/classTime.ts';
import { WEEK_COLORS } from '../../components/weekColors.ts';
import type { PlanCell, PlanGrid } from './planModel.ts';

const HEADERS = ['월', '화', '수', '목', '금', '토'];

export function MonthCalendar({ grid, onSelect }: { grid: PlanGrid; onSelect: (date: string) => void }) {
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
          <Cell key={c.date} cell={c} first={i % 6 === 0} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}

function Cell({ cell, first, onSelect }: { cell: PlanCell; first: boolean; onSelect: (date: string) => void }) {
  const red = Boolean(cell.holiday) && !cell.adjacent;
  const dateColor = cell.adjacent ? 'text-ink2' : red ? 'text-danger' : cell.weekday === 6 ? 'text-sat' : 'text-ink';
  return (
    <button
      type="button"
      onClick={() => onSelect(cell.date)}
      aria-label={`${cell.date}${cell.isToday ? ' 오늘' : ''}`}
      aria-current={cell.isToday ? 'date' : undefined}
      data-date={cell.date}
      className={`relative flex h-[112px] min-w-0 flex-col overflow-hidden border-t border-line2 p-1 text-left md:h-[96px] ${first ? '' : 'border-l'} ${cell.adjacent ? 'bg-adj' : 'bg-surface hover:bg-hover'}`}
    >
      <span className={`flex h-5 shrink-0 items-center font-bold ${cell.adjacent ? 'text-[11px] font-semibold' : 'text-[12.5px]'} ${dateColor}`}>
        {cell.isToday && !cell.adjacent ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pri text-[11.5px] text-white">{cell.label}</span>
        ) : (
          cell.label
        )}
      </span>

      {cell.holiday && (
        <span className={`block text-[10.5px] leading-[1.2] font-bold text-danger`}>
          {cell.holiday.name}
          {cell.holiday.teaches && !cell.adjacent && <small className="block text-[10.5px] font-extrabold text-ok">수업</small>}
        </span>
      )}

      {cell.weekNo && (!cell.holiday || cell.holiday.teaches) && (
        <span className={`mt-1 mb-1 block h-[5px] shrink-0 rounded-[3px] ${cell.adjacent ? 'opacity-40' : ''}`} style={{ background: WEEK_COLORS[cell.weekNo] }} />
      )}

      {cell.closure && (
        <span className="mt-0.5 line-clamp-2 rounded-md bg-seg px-1 py-0.5 text-[10.5px] leading-[1.25] font-bold text-ink2 [word-break:keep-all]">{cell.closure}</span>
      )}
      {cell.skipped && <span className="mt-0.5 block text-[10.5px] leading-[1.25] font-bold text-ink2">휴강</span>}

      {cell.events.map((e) => (
        <span key={e} className="mt-0.5 line-clamp-2 text-[10.5px] leading-[1.25] font-bold whitespace-pre-line text-[#7A4A00] [word-break:keep-all]">
          {e}
        </span>
      ))}

      {cell.trials.map((t, i) => (
        <span
          key={i}
          className="mt-0.5 line-clamp-3 rounded-md bg-trial px-1 py-0.5 text-[10.5px] leading-[1.25] font-bold break-keep text-trial-ink [overflow-wrap:anywhere]"
        >
          {t}
        </span>
      ))}

      {cell.makeup && <MakeupMark summary={cell.makeup} />}
    </button>
  );
}

/** 토요 보강: 예약이 없으면 "보강데이" 한 줄, 있으면 "보강데이" + [시작 / 끝 2줄 | 오른쪽 띠 인원] */
function MakeupMark({ summary }: { summary: NonNullable<PlanCell['makeup']> }) {
  return (
    <>
      <span className="mt-0.5 block text-center text-[10.5px] font-extrabold text-mk-ink">보강데이</span>
      {summary.range && (
        <span className="mt-px flex overflow-hidden rounded-md bg-mk text-mk-ink">
          <span className="flex flex-1 flex-col items-center py-[3px] text-[10.5px] leading-[1.2] font-extrabold">
            {shortTime(summary.range[0])}
            <i className="my-px block h-px w-3/5 bg-current opacity-35" />
            {shortTime(summary.range[1])}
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
