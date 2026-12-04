// −/+ 10분 시간 입력(브라우저 기본 시간 입력칸 대신). 하린 시간표·반 정보와 같은 모양. 값은 'HH:MM'.
import { fromMinutes, toMinutes } from '../engine/classTime.ts';
import { hhmm12 } from '../engine/timeFmt.ts';

export function TimeStepper({ value, onChange, min = '06:00', max = '23:00', label, className = '', stepMin = 10 }: { stepMin?: number; value: string; onChange: (v: string) => void; min?: string; max?: string; label: string; className?: string }) {
  const m = toMinutes(value);
  const step = (d: number) => onChange(fromMinutes(Math.min(toMinutes(max), Math.max(toMinutes(min), m + d))));
  return (
    <div className={`flex items-center justify-between rounded-ctl border border-line bg-surface px-0.5 ${className}`} role="group" aria-label={label}>
      <button type="button" aria-label={`${label} ${stepMin}분 줄이기`} disabled={m <= toMinutes(min)} onClick={() => step(-stepMin)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-[20px] text-ink2 hover:bg-hover disabled:opacity-40">
        −
      </button>
      <b className="min-w-0 text-[16px]">{hhmm12(value)}</b>
      <button type="button" aria-label={`${label} ${stepMin}분 늘이기`} disabled={m >= toMinutes(max)} onClick={() => step(stepMin)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-[20px] text-ink2 hover:bg-hover disabled:opacity-40">
        +
      </button>
    </div>
  );
}
