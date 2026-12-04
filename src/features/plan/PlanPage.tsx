// 체험/보강 탭(예전 "달력" 탭). 머리 [안내 달력] + ⚙, ‹ 12월 › [오늘], 달력, 날짜를 누르면 시트.
// 주소: #/plan/<YYYY-MM>[/<YYYY-MM-DD>] — 날짜가 있으면 그 날짜 시트가 열린다
import { format } from 'date-fns';
import { useMemo, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { confirmMonth, isConfirmedMonth, unconfirmMonth } from '../../app/mutations.ts';
import { navigate } from '../../app/router.ts';
import { scheduleFor } from '../../app/scheduleInput.ts';
import { useRoster } from '../../app/RosterContext.tsx';
import { DateNav } from '../../components/DateNav.tsx';
import { CalendarIcon, LockIcon } from '../../components/icons.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ConfirmDialog } from '../../components/ui.tsx';
import { addMonthsYm, monthEnd, monthStart } from '../../engine/dates.ts';
import { monthName } from '../../engine/label.ts';
import { snapshotMonth } from '../../engine/schedule.ts';
import { DaySheet } from './DaySheet.tsx';
import { MonthCalendar, PlanLegend } from './MonthCalendar.tsx';
import { CELL_HEIGHT, buildPlanGrid } from './planModel.ts';
import { useIsWide } from './useIsWide.ts';

const isYm = (s?: string): s is string => !!s && /^\d{4}-\d{2}$/.test(s);
const isDate = (s?: string): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function PlanPage({ month, date }: { month?: string; date?: string }) {
  const { data, commit } = useAppData();
  const { roster } = useRoster();
  const today = format(new Date(), 'yyyy-MM-dd');
  const thisMonth = today.slice(0, 7);
  const ym = isYm(month) ? month : thisMonth;
  const mon = monthName(ym);
  const confirmed = isConfirmedMonth(data, ym);
  const [dialog, setDialog] = useState<'confirm' | 'unconfirm' | null>(null);

  const wide = useIsWide();
  const grid = useMemo(() => buildPlanGrid(data, roster, ym, today, wide ? CELL_HEIGHT.pc : CELL_HEIGHT.phone), [data, roster, ym, today, wide]);
  const go = (path: string) => navigate(path);

  const doConfirm = async () => {
    setDialog(null);
    const out = scheduleFor(data, { from: monthStart(ym), to: monthEnd(ym) });
    await commit(confirmMonth(data, ym, snapshotMonth(out, ym), new Date().toISOString()), `${mon}을 확정했어요`);
  };
  const doUnconfirm = async () => {
    setDialog(null);
    await commit(unconfirmMonth(data, ym), `${mon} 확정을 풀었어요`);
  };

  return (
    <div>
      <PageHeader title="체험/보강" shortcut={{ label: '안내 달력', onClick: () => go('/export'), icon: <CalendarIcon className="h-5 w-5" /> }} onGear={() => go('/plan/settings')} />
      <DateNav
        title={`${ym.slice(0, 4)}년 ${mon}`}
        prevLabel="이전 달"
        nextLabel="다음 달"
        onPrev={() => go(`/plan/${addMonthsYm(ym, -1)}`)}
        onNext={() => go(`/plan/${addMonthsYm(ym, 1)}`)}
        onToday={() => go(`/plan/${thisMonth}`)}
        badge={
          <button
            type="button"
            onClick={() => setDialog(confirmed ? 'unconfirm' : 'confirm')}
            aria-label={confirmed ? `${mon} 확정 풀기` : `${mon} 확정하기`}
            className="flex h-[26px] items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[12px] font-bold text-ink2"
          >
            {confirmed && <LockIcon className="h-3 w-3" />}
            {confirmed ? '확정' : '초안'}
          </button>
        }
      />
      <MonthCalendar grid={grid} wide={wide} onSelect={(d) => go(`/plan/${ym}/${d}`)} />
      <PlanLegend />

      {isDate(date) && <DaySheet key={date} date={date} onClose={() => go(`/plan/${ym}`)} />}

      {dialog === 'confirm' && (
        <ConfirmDialog title={`${mon}을 확정할까요?`} body={`확정하면 앞 달을 바꿔도 ${mon}은 그대로예요.`} confirmLabel="확정" onConfirm={doConfirm} onCancel={() => setDialog(null)} />
      )}
      {dialog === 'unconfirm' && (
        <ConfirmDialog title={`${mon} 확정을 풀까요?`} body="풀면 수업 날짜가 다시 계산돼요." confirmLabel="확정 풀기" danger onConfirm={doUnconfirm} onCancel={() => setDialog(null)} />
      )}
    </div>
  );
}
