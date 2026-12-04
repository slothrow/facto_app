// 수업 길이·기간 한정 입력(SPEC_students 14.1). 반 추가·수정(ClassForm)과 시안 반(SimClassSheet)이 같이 쓴다.
import { useState } from 'react';
import { Field, inputClass } from '../../../components/ui.tsx';
import { CLASS_MINUTES, MAX_LESSON_MINUTES, MIN_LESSON_MINUTES, type LessonLength } from '../../../engine/classTime.ts';
import { addMonthsYm, monthOf } from '../../../engine/dates.ts';

const ymLabel = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5))}월 진도`;

/** 수업 길이 칩: 50분 / 90분 / 그 외(30~120분을 −/+ 로 고른다) */
export const lengthChipOf = (minutes: number): '50' | '90' | 'other' => (minutes === 50 ? '50' : minutes === 90 ? '90' : 'other');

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
  // 50분·90분이 아니면 "그 외"가 켜진 상태. 누르면 −/+ 로 30~120분을 고른다
  const [other, setOther] = useState(lengthChipOf(minutes) === 'other');
  const chip = (on: boolean) => `h-11 flex-1 rounded-ctl border text-[15px] font-bold ${on ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink'}`;
  return (
    <>
      <Field label="수업 길이" hint={hint}>
        <div className="flex gap-2">
          <button type="button" aria-pressed={!other && minutes === 50} className={chip(!other && minutes === 50)} onClick={() => { setOther(false); setMinutes(50); }}>
            50분
          </button>
          <button type="button" aria-pressed={!other && minutes === 90} className={chip(!other && minutes === 90)} onClick={() => { setOther(false); setMinutes(90); }}>
            90분
          </button>
          <button type="button" aria-pressed={other} className={chip(other)} onClick={() => setOther(true)}>
            그 외 ›
          </button>
        </div>
      </Field>
      {other && (
        <div className="flex items-center justify-between rounded-ctl border border-line px-1.5">
          <button type="button" aria-label="10분 줄이기" disabled={minutes <= MIN_LESSON_MINUTES} onClick={() => setMinutes(Math.max(MIN_LESSON_MINUTES, minutes - 10))} className="flex h-11 w-11 items-center justify-center rounded-ctl text-[20px] text-ink2 hover:bg-hover disabled:opacity-40">
            −
          </button>
          <b className="text-[16px]">{minutes}분</b>
          <button type="button" aria-label="10분 늘이기" disabled={minutes >= MAX_LESSON_MINUTES} onClick={() => setMinutes(Math.min(MAX_LESSON_MINUTES, minutes + 10))} className="flex h-11 w-11 items-center justify-center rounded-ctl text-[20px] text-ink2 hover:bg-hover disabled:opacity-40">
            +
          </button>
        </div>
      )}
      {minutes !== CLASS_MINUTES && (
        <div className="space-y-2 rounded-ctl bg-bg p-3">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-pri" checked={limited} onChange={(e) => setLimited(e.target.checked)} />
            <span className="text-[15px]">
              기간 한정 <span className="text-[13px] text-ink2">(끝나면 50분으로 돌아가요)</span>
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
            <p role="alert" className="text-[15px] text-danger">
              끝 달이 시작보다 빠를 수 없어요.
            </p>
          )}
          {periodOn && !bad && (
            <p className="text-[13px] text-ink2">
              {ymLabel(from)}부터 {ymLabel(to)}까지 {minutes}분, 그 밖은 50분이에요.
            </p>
          )}
        </div>
      )}
    </>
  );
}
