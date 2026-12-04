// ⚙ 체험/보강 설정 > 보강데이 시간(기본). 그날만 바꾸는 건 날짜 시트에서.
import { useAppData } from '../../app/AppDataContext.tsx';
import { updateSettings } from '../../app/mutations.ts';
import { Card } from '../../components/ui.tsx';
import { hhmm12 } from '../../engine/timeFmt.ts';
import { MakeupHoursEditor } from './MakeupHoursEditor.tsx';
import { DEFAULT_MAKEUP_HOURS, defaultMakeupHours } from './makeupModel.ts';

export function MakeupHoursSection() {
  const { data, commit } = useAppData();
  const hours = defaultMakeupHours(data.settings);
  const isDefault = hours.start === DEFAULT_MAKEUP_HOURS.start && hours.end === DEFAULT_MAKEUP_HOURS.end;
  return (
    <Card title="보강데이 시간">
      <p className="mb-2 text-[13px] text-ink2">토요 보강 타임(30분)이 이 시간에 맞춰 나와요. 그날만 다르게 하려면 날짜를 눌러 바꿔요.</p>
      <MakeupHoursEditor value={hours} onChange={(h) => commit(updateSettings(data, { makeup: { ...data.settings.makeup, ...h } }))} />
      <p className="mt-2 text-[13px] text-ink2">
        지금 {hhmm12(hours.start)}~{hhmm12(hours.end)}
        {isDefault ? ' (기본)' : ''}
      </p>
    </Card>
  );
}
