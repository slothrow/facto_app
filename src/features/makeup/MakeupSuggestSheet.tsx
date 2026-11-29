// 결석을 표시한 뒤 뜨는 "보강 잡을까요?" 바텀시트(SPEC_students 14.2).
// 같은 진도 반(3주 안, 5명 미만) / 이번 달 토요 보강데이 칸 / 월 1회 안내. 누르면 바로 저장하고 닫는다.
import { useMemo } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { todayStr, useRoster } from '../../app/RosterContext.tsx';
import { BottomSheet, Button } from '../../components/ui.tsx';
import { shortTime } from '../../engine/classTime.ts';
import { weekdayOf } from '../../engine/dates.ts';
import { WEEKDAY_NAMES, classDisplayName } from '../roster/rosterModel.ts';
import { curriculumOf } from '../curriculum/curriculumModel.ts';
import { SLOT_WARN_COUNT, planAddBooking } from './makeupModel.ts';
import { planAddGuest, suggestMakeup, type AbsenceRef } from './makeupSuggest.ts';

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}(${WEEKDAY_NAMES[weekdayOf(d)]})`;

export function MakeupSuggestSheet({ absence, onClose }: { absence: AbsenceRef; onClose: () => void }) {
  const { data, showToast } = useAppData();
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const student = roster.students.find((s) => s.id === absence.studentId);
  const absentClass = roster.classes.find((c) => c.id === absence.classId);
  const s = useMemo(() => suggestMakeup(data, roster, curriculumOf(data), absence, today), [data, roster, absence, today]);

  const toWeekday = async (date: string, classId: string, label: string) => {
    if (await mutate(planAddGuest(date, classId, absence.studentId), `${label}에 보강으로 넣었어요`)) onClose();
  };
  const toSaturday = async (date: string, time: string, count: number) => {
    const plan = planAddBooking(roster, absence.studentId, date, time);
    if (!plan.ok) {
      showToast(plan.reason);
      return;
    }
    const ok = await mutate(plan.change, `${md(date)} ${shortTime(time)} 토요 보강에 넣었어요${count + 1 >= SLOT_WARN_COUNT ? ` (이 타임 ${count + 1}명이에요)` : ''}`);
    if (ok) onClose();
  };

  return (
    <BottomSheet title="보강 잡을까요?" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-base text-stone-700">
          <b>{student?.name ?? '아이'}</b>가 {md(absence.date)} {absentClass ? classDisplayName(absentClass, absence.date) : '수업'}에 결석했어요.
          {s.code && <span className="ml-1 rounded bg-stone-100 px-1.5 text-sm font-semibold">{s.code}</span>}
        </p>

        {s.monthlyLimit && <p className="rounded-xl bg-amber-50 p-3 text-base text-amber-900">{s.monthlyLimit}</p>}

        <section className="space-y-2">
          <h3 className="text-base font-bold">같은 진도 수업 (오늘부터 3주 안, 5명 미만)</h3>
          {s.weekday.length === 0 ? (
            <p className="rounded-xl bg-stone-50 p-3 text-base text-stone-600">{s.codeNote ?? '같은 진도를 수업하는 다른 반 중 자리가 있는 날이 없어요.'}</p>
          ) : (
            <ul className="space-y-2">
              {s.weekday.map((o) => (
                <li key={`${o.date}-${o.classId}`} className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold">
                      {md(o.date)} {shortTime(o.startTime)}
                    </div>
                    <div className="truncate text-sm text-stone-600">
                      {o.className} · 현재 {o.count}명
                    </div>
                  </div>
                  <Button variant="primary" className="shrink-0 px-3" onClick={() => void toWeekday(o.date, o.classId, `${md(o.date)} ${o.className}`)}>
                    이 반으로 보강
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-bold">토요 보강데이</h3>
          {s.saturday.length === 0 ? (
            <p className="rounded-xl bg-stone-50 p-3 text-base text-stone-600">남은 토요 보강데이가 없어요.</p>
          ) : (
            s.saturday.map((d) => (
              <div key={d.date} className="rounded-xl border border-fuchsia-200 bg-fuchsia-50/50 p-2">
                <div className="mb-1 px-1 text-base font-semibold text-fuchsia-900">{md(d.date)} · 30분 단위</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {d.slots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      onClick={() => void toSaturday(d.date, slot.time, slot.count)}
                      className="min-h-11 rounded-xl border border-fuchsia-200 bg-white px-1 text-base active:bg-fuchsia-100"
                    >
                      {shortTime(slot.time)}
                      <span className={`ml-1 text-xs ${slot.count >= SLOT_WARN_COUNT ? 'font-bold text-red-700' : 'text-stone-500'}`}>{slot.count > 0 ? `${slot.count}명` : ''}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>

        <Button className="w-full" onClick={onClose}>
          나중에
        </Button>
      </div>
    </BottomSheet>
  );
}
