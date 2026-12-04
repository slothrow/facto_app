// 월 입력(브라우저 기본 월 칸 대신): ‹ 2026년 11월 ›. 값은 'YYYY-MM'.
import { addMonthsYm } from '../engine/dates.ts';
import { ChevronLeft, ChevronRight } from './icons.tsx';

export function MonthStepper({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="flex items-center justify-between rounded-ctl border border-line bg-surface px-0.5" role="group" aria-label={label}>
      <button type="button" aria-label={`${label} 이전 달`} onClick={() => onChange(addMonthsYm(value, -1))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <b className="text-[15px]">
        {value.slice(0, 4)}년 {Number(value.slice(5))}월
      </b>
      <button type="button" aria-label={`${label} 다음 달`} onClick={() => onChange(addMonthsYm(value, 1))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
