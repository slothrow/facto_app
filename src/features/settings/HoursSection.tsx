// 설정: 요일별 운영 시간(편성·빈자리에서 씀)과 학년별 선호 시간대(SPEC_home 2.3 B).
import { useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { updateSettings } from '../../app/mutations.ts';
import { TimeStepper } from '../../components/TimeStepper.tsx';
import { Button, Card, Toggle } from '../../components/ui.tsx';
import { gradeLabel } from '../../engine/grade.ts';
import { WEEKDAY_NAMES } from '../../engine/label.ts';
import { SIM_WEEKDAYS, withHoursDefaults } from '../../engine/simulator/model.ts';
import type { Weekday } from '../../engine/types.ts';
import { DEFAULT_PREFERRED_AFTER } from '../../engine/vacancy.ts';

/** 빈자리에서 고르는 학년(5세~초3) */
export const VACANCY_GRADES = [4, 5, 6, 7, 8, 9];

export const preferredOf = (saved?: Partial<Record<number, string | null>>) => ({ ...DEFAULT_PREFERRED_AFTER, ...(saved ?? {}) });

export function HoursSection() {
  const { data, commit } = useAppData();
  const [hours, setHours] = useState(() => withHoursDefaults(data.settings.operatingHours));
  const [pref, setPref] = useState(() => preferredOf(data.settings.gradePreferredAfter));
  const same = (h: typeof hours) => SIM_WEEKDAYS.every((wd) => h[wd].start === h[1].start && h[wd].end === h[1].end);
  const [allSame, setAllSame] = useState(() => same(withHoursDefaults(data.settings.operatingHours)));
  const dirty =
    JSON.stringify(hours) !== JSON.stringify(withHoursDefaults(data.settings.operatingHours)) ||
    JSON.stringify(pref) !== JSON.stringify(preferredOf(data.settings.gradePreferredAfter));
  const bad = SIM_WEEKDAYS.some((wd) => !hours[wd].start || !hours[wd].end || hours[wd].start >= hours[wd].end);

  const setDay = (wd: Weekday, key: 'start' | 'end', v: string) => setHours((h) => ({ ...h, [wd]: { ...h[wd], [key]: v } }));
  /** 모든 요일 같게: 월요일 값을 전 요일에 적용 */
  const setAll = (key: 'start' | 'end', v: string) => setHours((h) => Object.fromEntries(SIM_WEEKDAYS.map((wd) => [wd, { ...h[wd], [key]: v }])) as typeof h);

  return (
    <>
      <Card title="운영 시간">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[15px] font-bold">모든 요일 같게</span>
          <Toggle on={allSame} label="모든 요일 같게" onChange={(v) => { setAllSame(v); if (v) setHours((h) => Object.fromEntries(SIM_WEEKDAYS.map((wd) => [wd, { ...h[1] }])) as typeof h); }} />
        </div>
        {allSame ? (
          <div className="flex items-center gap-2">
            <TimeStepper className="min-w-0 flex-1" label="시작" value={hours[1].start} onChange={(v) => setAll('start', v)} />
            <span className="shrink-0 text-ink2">~</span>
            <TimeStepper className="min-w-0 flex-1" label="끝" value={hours[1].end} onChange={(v) => setAll('end', v)} />
          </div>
        ) : (
          <ul className="space-y-2">
            {SIM_WEEKDAYS.map((wd) => (
              <li key={wd} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-[15px] font-bold">{WEEKDAY_NAMES[wd]}</span>
                <TimeStepper className="min-w-0 flex-1" label={`${WEEKDAY_NAMES[wd]} 시작`} value={hours[wd].start} onChange={(v) => setDay(wd, 'start', v)} />
                <span className="shrink-0 text-ink2">~</span>
                <TimeStepper className="min-w-0 flex-1" label={`${WEEKDAY_NAMES[wd]} 끝`} value={hours[wd].end} onChange={(v) => setDay(wd, 'end', v)} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[13px] text-ink2">첫 수업 시작 ~ 마지막 수업 끝이에요.</p>
      </Card>

      <Card title="학년별 선호 시간대">
        <ul className="divide-y divide-line2">
          {VACANCY_GRADES.map((g) => (
            <li key={g} className="flex items-center gap-2 py-1.5">
              <span className="inline-flex h-[26px] w-12 shrink-0 items-center justify-center rounded-lg bg-seg text-[13px] font-extrabold text-ink2">{gradeLabel(g)}</span>
              {pref[g] ? (
                <>
                  <TimeStepper className="min-w-0 flex-1" label={`${gradeLabel(g)} 선호 시작`} value={pref[g]!} onChange={(v) => setPref((p) => ({ ...p, [g]: v }))} />
                  <span className="shrink-0 text-[13px] text-ink2">이후</span>
                  <button type="button" aria-label={`${gradeLabel(g)} 선호 비우기`} onClick={() => setPref((p) => ({ ...p, [g]: null }))} className="flex h-11 shrink-0 items-center rounded-ctl px-2 text-[13px] font-bold text-ink2 hover:bg-hover">
                    비우기
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setPref((p) => ({ ...p, [g]: '16:00' }))} className="flex h-11 flex-1 items-center rounded-ctl border border-dashed border-line px-3 text-[14px] font-bold text-ink2 hover:bg-hover">
                  없음 · 정하기
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-ink2">이 시각 이후의 새 반 시각을 위에 올려요.</p>
        <Button variant="primary" className="mt-3 w-full" disabled={!dirty || bad} onClick={() => commit(updateSettings(data, { operatingHours: hours, gradePreferredAfter: pref }), '운영 시간을 저장했어요')}>
          저장
        </Button>
      </Card>
    </>
  );
}
