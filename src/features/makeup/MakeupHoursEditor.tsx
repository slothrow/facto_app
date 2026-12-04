// 보강데이 시간 시작·끝 −/+ 스테퍼(30분 단위). 설정(기본 시간)과 날짜 시트(그날만)가 같이 쓴다.
import { fromMinutes, toMinutes } from '../../engine/classTime.ts';
import { TimeStepper } from '../../components/TimeStepper.tsx';
import { MAKEUP_MINUTES, type MakeupHours } from './makeupModel.ts';

export function MakeupHoursEditor({ value, onChange }: { value: MakeupHours; onChange: (v: MakeupHours) => void }) {
  const s = toMinutes(value.start);
  const e = toMinutes(value.end);
  return (
    <div className="grid grid-cols-2 gap-2">
      <TimeStepper
        className="min-w-0"
        label="시작"
        stepMin={MAKEUP_MINUTES}
        min="07:00"
        max={fromMinutes(e - MAKEUP_MINUTES)}
        value={value.start}
        onChange={(v) => onChange({ ...value, start: v })}
      />
      <TimeStepper
        className="min-w-0"
        label="끝"
        stepMin={MAKEUP_MINUTES}
        min={fromMinutes(s + MAKEUP_MINUTES)}
        max="20:00"
        value={value.end}
        onChange={(v) => onChange({ ...value, end: v })}
      />
    </div>
  );
}
