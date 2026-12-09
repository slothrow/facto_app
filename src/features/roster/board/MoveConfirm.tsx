// 실제 시간표에서 반을 끌어 놓았을 때 확인 시트(PROMPTS_26 T2). 날짜부터 바뀌게 한다.
import { useMemo, useState } from 'react';
import { DatePickSheet } from '../../../components/DateField.tsx';
import { BottomSheet, Button } from '../../../components/ui.tsx';
import { addDays, weekdayOf } from '../../../engine/dates.ts';
import { classGradeLabel, WEEKDAY_NAMES } from '../rosterModel.ts';
import { shortTime } from '../../../engine/classTime.ts';
import { shortDateDay } from '../../../engine/timeFmt.ts';
import { useRoster } from '../../../app/RosterContext.tsx';
import type { ClassRow, RosterChange } from '../../../storage/rosterTypes.ts';
import { weekFromLabel } from './boardModel.ts';
import { planClassMove } from './moveClass.ts';

export const mondayOf = (d: string) => addDays(d, -((weekdayOf(d) + 6) % 7));
/** 기본 날짜: 다음 주 월요일 */
export const nextMonday = (today: string) => addDays(mondayOf(today), 7);

export function MoveConfirm({
  cls,
  to,
  today,
  minutes,
  onClose,
  onDone,
}: {
  cls: ClassRow;
  to: { weekday: number; startTime: string };
  today: string;
  minutes: (c: ClassRow) => number;
  onClose: () => void;
  onDone: (change: RosterChange) => void;
}) {
  const { roster } = useRoster();
  const [from, setFrom] = useState(nextMonday(today));
  const [pick, setPick] = useState(false);
  const plan = useMemo(
    () => planClassMove({ roster, classId: cls.id, weekday: to.weekday, startTime: to.startTime, from, today, minutes }),
    [roster, cls.id, to.weekday, to.startTime, from, today, minutes],
  );
  const dayChanged = cls.weekday !== to.weekday;
  const grade = classGradeLabel(cls, today);
  return (
    <BottomSheet title={`${grade}반을 옮길까요?`} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-[17px] font-extrabold">
          {WEEKDAY_NAMES[cls.weekday]} {shortTime(cls.startTime)} → {WEEKDAY_NAMES[to.weekday]} {shortTime(to.startTime)}
        </p>
        <p className="text-[15px] text-ink2">아이 {plan.headcount}명의 수업 시간이 바뀌어요.</p>
        {dayChanged && <p className="text-[14px] text-ink2">요일이 바뀌면 진도·브리핑 날짜도 {WEEKDAY_NAMES[to.weekday]}요일을 따라가요.</p>}
        <button
          type="button"
          onClick={() => setPick(true)}
          className="flex min-h-11 w-full items-center justify-between rounded-ctl border border-line bg-surface px-3 text-left text-[15px]"
        >
          <span className="text-ink2">언제부터</span>
          <span className="font-bold">
            {weekFromLabel(from, today, mondayOf)} · {shortDateDay(from, today)} ›
          </span>
        </button>
        {plan.note && <p className="text-[13px] text-ink2">{plan.note}</p>}
        {plan.error && <p className="text-[14px] font-bold text-danger">{plan.error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={onClose}>그대로 두기</Button>
          <Button variant="primary" disabled={!plan.ok} onClick={() => onDone(plan.change)}>
            옮기기
          </Button>
        </div>
      </div>
      {pick && (
        <DatePickSheet
          title="언제부터"
          value={from}
          onPick={(d) => {
            setFrom(d);
            setPick(false);
          }}
          onClose={() => setPick(false)}
        />
      )}
    </BottomSheet>
  );
}
