// 수업 길이·기간 한정 입력(SPEC_students 14.1). 반 추가·수정(ClassForm)과 시안 반(SimClassSheet)이 같이 쓴다.
import { useState } from 'react';
import { Field, inputClass } from '../../../components/ui.tsx';
import { CLASS_MINUTES, MAX_LESSON_MINUTES, MIN_LESSON_MINUTES, type LessonLength } from '../../../engine/classTime.ts';
import { addMonthsYm, monthOf } from '../../../engine/dates.ts';

const LENGTHS = Array.from({ length: (MAX_LESSON_MINUTES - MIN_LESSON_MINUTES) / 10 + 1 }, (_, i) => MIN_LESSON_MINUTES + i * 10);
const ymLabel = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5))}월 진도`;

/** 입력 상태. fields()가 저장할 값(50분이면 기간은 비움)을 돌려준다 */
export function useLessonLength(initial: LessonLength | undefined, today: string) {
  const thisMonth = monthOf(today);
  const [minutes, setMinutes] = useState(initial?.lessonMinutes ?? CLASS_MINUTES);
  const [limited, setLimited] = useState(Boolean(initial?.minutesFrom && initial?.minutesTo));
  const [from, setFrom] = useState(initial?.minutesFrom ?? thisMonth);
  const [to, setTo] = useState(initial?.minutesTo ?? addMonthsYm(thisMonth, 2));
  const periodOn = limited && minutes !== CLASS_MINUTES;
  const bad = periodOn && from > to;
  const fields = (): Required<LessonLength> => ({ lessonMinutes: minutes, minutesFrom: periodOn ? from : null, minutesTo: periodOn ? to : null });
  return { minutes, setMinutes, limited, setLimited, from, setFrom, to, setTo, periodOn, bad, fields, thisMonth };
}
export type LessonLengthState = ReturnType<typeof useLessonLength>;

export function LessonLengthFields({ state, hint }: { state: LessonLengthState; hint?: string }) {
  const { minutes, setMinutes, limited, setLimited, from, setFrom, to, setTo, periodOn, bad, thisMonth } = state;
  const choices = Array.from({ length: 24 }, (_, i) => addMonthsYm(thisMonth, i - 3));
  for (const m of [from, to]) if (!choices.includes(m)) choices.push(m);
  choices.sort();
  return (
    <>
      <Field label="수업 길이" hint={hint ?? '30~120분, 10분 단위. 기본은 50분'}>
        <select className={inputClass} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {LENGTHS.map((m) => (
            <option key={m} value={m}>
              {m}분{m === CLASS_MINUTES ? ' (기본)' : ''}
            </option>
          ))}
        </select>
      </Field>
      {minutes !== CLASS_MINUTES && (
        <div className="space-y-2 rounded-xl bg-violet-50 p-3">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-violet-700" checked={limited} onChange={(e) => setLimited(e.target.checked)} />
            <span className="text-base">
              기간 한정 <span className="text-sm text-stone-600">(끝나면 50분으로 자동 복귀)</span>
            </span>
          </label>
          {limited && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="시작 수업월">
                <select className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)}>
                  {choices.map((m) => (
                    <option key={m} value={m}>
                      {ymLabel(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="끝 수업월">
                <select className={inputClass} value={to} onChange={(e) => setTo(e.target.value)}>
                  {choices.map((m) => (
                    <option key={m} value={m}>
                      {ymLabel(m)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
          {bad && (
            <p role="alert" className="text-base text-red-700">
              끝 수업월이 시작보다 빠를 수 없어요.
            </p>
          )}
          {periodOn && !bad && (
            <p className="text-sm text-stone-600">
              {ymLabel(from)}부터 {ymLabel(to)}까지 {minutes}분, 그 밖은 50분이에요.
            </p>
          )}
        </div>
      )}
    </>
  );
}
