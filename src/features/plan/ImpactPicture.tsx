// 바뀌는 일정을 글 목록 대신 그림으로(시안 v3 "휴강 누름"): 그 요일 4주를 "지금 / 바뀐 뒤" 두 줄 칩으로 놓고 바뀌는 칸만 테두리.
import { Button } from '../../components/ui.tsx';
import { WEEK_COLORS } from '../../components/weekColors.ts';
import { WEEKDAY_NAMES } from '../../engine/label.ts';
import type { ImpactDay, ImpactDiagram } from './planModel.ts';

const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

function Row({ name, days, changed }: { name: string; days: ImpactDay[]; changed?: Set<string> }) {
  return (
    <div className="flex items-end gap-1.5">
      <span className="w-[46px] shrink-0 pb-[7px] text-[12px] font-extrabold text-ink2">{name}</span>
      {days.map((d) => (
        <span key={d.date} className="min-w-0 flex-1 text-center">
          <i className="mb-[3px] block text-[12px] not-italic text-ink2">{md(d.date)}</i>
          {d.off ? (
            <b className={`flex h-[30px] items-center justify-center rounded-lg border-[1.5px] border-dashed border-danger bg-surface text-[12.5px] font-extrabold text-danger ${changed?.has(d.date) ? 'outline outline-2 outline-ink' : ''}`}>휴강</b>
          ) : (
            <b
              className={`flex h-[30px] items-center justify-center rounded-lg border-2 text-[12.5px] font-extrabold text-ink ${changed?.has(d.date) ? 'border-ink' : 'border-transparent'}`}
              style={{ background: d.weekNo ? WEEK_COLORS[d.weekNo] : '#EEF0F3' }}
            >
              {d.label ?? '-'}
            </b>
          )}
        </span>
      ))}
    </div>
  );
}

export function ImpactPicture({ diagram }: { diagram: ImpactDiagram | null }) {
  if (!diagram) return <p className="rounded-box bg-bg px-3 py-3 text-[15px] text-ink2">다른 수업 날짜에는 영향이 없어요.</p>;
  return (
    <div>
      <p className="mb-2 text-[15px] font-bold">{WEEKDAY_NAMES[diagram.weekday]}요일반이 바뀌어요</p>
      <div className="rounded-box bg-bg px-2.5 py-3">
        <Row name="지금" days={diagram.before} />
        <div className="my-1 ml-[52px] text-[16px] text-ink3" aria-hidden>
          ↓
        </div>
        <Row name="바뀐 뒤" days={diagram.after} changed={diagram.changed} />
        <p className="mt-2 text-center text-[12.5px] text-ink2">테두리 = 바뀌는 날 · {diagram.note}</p>
      </div>
      {diagram.otherWeekdays > 0 && <p className="mt-2 text-[13px] text-ink2">그 외 {diagram.otherWeekdays}개 요일도 밀려요.</p>}
    </div>
  );
}

/** 그림 + [적용]/[취소] */
export function ImpactBody({ diagram, applyLabel, onApply, onCancel, danger }: { diagram: ImpactDiagram | null; applyLabel: string; onApply: () => void; onCancel: () => void; danger?: boolean }) {
  return (
    <div>
      <ImpactPicture diagram={diagram} />
      <Button variant={danger ? 'danger' : 'primary'} className="mt-3 w-full" onClick={onApply}>
        {applyLabel}
      </Button>
      <Button variant="ghost" className="mt-1.5 w-full" onClick={onCancel}>
        취소
      </Button>
    </div>
  );
}
