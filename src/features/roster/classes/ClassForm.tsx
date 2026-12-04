// 반 추가·수정 바텀시트. 시간이 겹치면 저장 불가, 간격 10분 미만이면 경고만.
import { useState } from 'react';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { Button, BottomSheet, Field, inputClass } from '../../../components/ui.tsx';
import { CLASS_MINUTES, checkClassTime, endTimeOf, startTimeOptions } from '../../../engine/classTime.ts';
import { hhmm12 } from '../../../engine/timeFmt.ts';
import { classGradeCodeOn, gradeOptions, gradeToStore } from '../../../engine/grade.ts';
import type { Weekday } from '../../../engine/types.ts';
import { newId, type ClassRow } from '../../../storage/rosterTypes.ts';
import { CLASS_WEEKDAYS, STANDARD_SLOTS, WEEKDAY_NAMES, classDisplayName, firstFreeStart } from '../rosterModel.ts';
import { LessonLengthFields, useLessonLength } from './LessonLengthFields.tsx';


/** 새 반의 기본 요일(준 값이 없으면 월) */
const weekday0 = (initial?: ClassRow, preset?: { weekday: Weekday }): Weekday => initial?.weekday ?? preset?.weekday ?? 1;

export function ClassForm({
  initial,
  preset,
  onClose,
  onSaved,
}: {
  initial?: ClassRow;
  /** 새 반: 시간표 빈칸에서 열 때 요일·시간 미리 채움 */
  preset?: { weekday: Weekday; startTime: string };
  onClose: () => void;
  onSaved?: (c: ClassRow) => void;
}) {
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const [weekday, setWeekday] = useState<Weekday>(initial?.weekday ?? preset?.weekday ?? 1);
  // 새 반을 열자마자 빨간 오류가 뜨지 않게, 기본 시작 시각은 다른 반과 겹치지 않는 첫 시각으로 잡는다
  const [startTime, setStartTime] = useState(
    () => initial?.startTime ?? preset?.startTime ?? firstFreeStart(roster.classes, weekday0(initial, preset), CLASS_MINUTES, today, [...new Set([...STANDARD_SLOTS, ...startTimeOptions()])], '16:30'),
  );
  // -1 = 학년 미정
  const [grade, setGrade] = useState<number>(initial ? (classGradeCodeOn(initial, today) ?? -1) : 7);
  const [alias, setAlias] = useState(initial?.alias ?? '');
  const [openedOn, setOpenedOn] = useState(initial?.openedOn ?? '');
  const [memo, setMemo] = useState(initial?.memo ?? '');
  const [id] = useState(() => initial?.id ?? newId());
  const len = useLessonLength(initial, today);
  // 오류는 사용자가 요일·시간·길이를 바꾼 뒤에 겹칠 때만 보여 준다
  const [firstKey] = useState(() => `${weekday}|${startTime}|${len.minutes}`);
  const touched = `${weekday}|${startTime}|${len.minutes}` !== firstKey;

  const draft: ClassRow = {
    id,
    weekday,
    startTime,
    ...(grade < 0 ? { gradeCode: null, gradeBasisYear: null } : gradeToStore(grade, today)),
    alias: alias.trim() || null,
    openedOn: openedOn || null,
    closedOn: initial?.closedOn ?? null,
    memo: memo.trim() || null,
    ...len.fields(),
  };
  // 학년을 바꾸지 않았으면 원래 기준 학년도를 그대로 둔다
  if (initial && (classGradeCodeOn(initial, today) ?? -1) === grade) {
    draft.gradeCode = initial.gradeCode;
    draft.gradeBasisYear = initial.gradeBasisYear;
  }

  const { conflicts, tight } = checkClassTime(draft, roster.classes, today);
  const times = startTimeOptions();
  if (!times.includes(startTime)) times.push(startTime);

  const save = async () => {
    if (conflicts.length > 0 || len.bad) return;
    const ok = await mutate({ upsert: { classes: [draft] } }, initial ? '반 정보를 고쳤어요' : '반을 만들었어요');
    if (ok) {
      onSaved?.(draft);
      onClose();
    }
  };

  const [more, setMore] = useState(Boolean(initial?.alias || initial?.openedOn));
  const shift = (d: number) => {
    const i = times.indexOf(startTime);
    const next = times[Math.min(times.length - 1, Math.max(0, i + d))];
    if (next) setStartTime(next);
  };
  const chip = (on: boolean) => `h-11 rounded-ctl border text-[15px] font-bold ${on ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink'}`;

  return (
    <BottomSheet title={initial ? '반 정보 고치기' : '반 추가'} onClose={onClose}>
      <div className="space-y-4">
        <Field label="요일">
          <div className="flex gap-2">
            {CLASS_WEEKDAYS.map((wd) => (
              <button key={wd} type="button" aria-pressed={weekday === wd} onClick={() => setWeekday(wd)} className={`flex-1 ${chip(weekday === wd)}`}>
                {WEEKDAY_NAMES[wd]}
              </button>
            ))}
          </div>
        </Field>

        <Field label="시작 시간" hint={`${hhmm12(startTime)} ~ ${hhmm12(endTimeOf(startTime, len.minutes))}`}>
          <div className="flex items-center justify-between rounded-ctl border border-line px-1.5">
            <button type="button" aria-label="10분 앞으로" onClick={() => shift(-1)} className="flex h-11 w-11 items-center justify-center rounded-ctl text-[20px] text-ink2 hover:bg-hover">
              −
            </button>
            <b className="text-[17px]">{hhmm12(startTime)}</b>
            <button type="button" aria-label="10분 뒤로" onClick={() => shift(1)} className="flex h-11 w-11 items-center justify-center rounded-ctl text-[20px] text-ink2 hover:bg-hover">
              +
            </button>
          </div>
        </Field>

        <LessonLengthFields state={len} />

        <Field label="학년">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[{ code: -1, label: '미정' }, ...gradeOptions()].map((g) => (
              <button key={g.code} type="button" aria-pressed={grade === g.code} onClick={() => setGrade(g.code)} className={`min-w-[3.6rem] shrink-0 px-3 ${chip(grade === g.code)}`}>
                {g.label}
              </button>
            ))}
          </div>
        </Field>

        <Field label="메모 (선택)">
          <textarea className={`${inputClass} min-h-20 py-2`} value={memo} onChange={(e) => setMemo(e.target.value)} />
        </Field>

        {!more ? (
          <button type="button" onClick={() => setMore(true)} className="flex min-h-11 w-full items-center text-[14px] font-bold text-ink2">
            더 보기 (별칭·개설일)
          </button>
        ) : (
          <>
            <Field label="별칭 (선택)" hint={`반 이름: ${classDisplayName(draft, today)}`}>
              <input className={inputClass} value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="예: 심화" />
            </Field>
            <Field label="개설일 (선택)">
              <input type="date" className={inputClass} value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} />
            </Field>
          </>
        )}

        {touched && conflicts.length > 0 && (
          <p role="alert" className="rounded-ctl bg-danger-soft p-3 text-[15px] text-danger">
            시간이 겹쳐서 저장할 수 없어요: {conflicts.map((c) => classDisplayName(c, today)).join(', ')}
          </p>
        )}
        {touched && conflicts.length === 0 && tight.length > 0 && (
          <p className="rounded-ctl bg-bg p-3 text-[15px] text-ink2">쉬는 시간이 10분보다 짧아요: {tight.map((c) => classDisplayName(c, today)).join(', ')}.</p>
        )}

        <Button variant="primary" className="w-full" disabled={conflicts.length > 0 || len.bad} onClick={save}>
          저장
        </Button>
      </div>
    </BottomSheet>
  );
}
