// 한 페이지 주간 시간표(시안 v6 A안·v7·v9): 월~금 × 1:30~6:20. 반은 시작 시간에 맞춰 10분 단위로 위치를 잡는다.
// - 반 머리줄 = 시작 시간 + 인원("5:40 4/4"), 연한 학년 바탕 + 같은 계열 1px 테두리. 왼쪽 색 줄 없음. 학년 이름은 머리줄에 쓰지 않는다(색 + 범례).
// - 이름 13px 굵게, "박선우 초3"의 구분 글자는 9.5px 보조색. 빈자리는 빈 줄(글자 없음)
// - 50분이 아닌 반은 블록 길이대로 + 아래 작은 "90분 수업"
// - 눈금 16px(숫자만), 폰 좌우 여백 6px, 요일 사이 2px. PC도 폰과 같은 크기(가운데 640px 칸 안)
// - 이름 탭 → 시트(정보 수정 / 반 이동 / 학생 카드), 반 머리 탭 → 반 시트, 빈 곳 탭 → 그 요일·시간(10분 단위)으로 반 추가
import { useState, type MouseEvent } from 'react';
import { navigate } from '../../../app/router.ts';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { TONE_EDGE, TONE_HEAD, gradeTone } from '../../../components/ClassChip.tsx';
import { NameParts } from '../../../components/NameParts.tsx';
import { BottomSheet, Button, Field, inputClass } from '../../../components/ui.tsx';
import { useClassLengthOn } from '../../../app/courseMonth.ts';
import { CLASS_MINUTES, fromMinutes, toMinutes } from '../../../engine/classTime.ts';
import { weekdayOf } from '../../../engine/dates.ts';
import { classGradeCodeOn } from '../../../engine/grade.ts';
import type { Weekday } from '../../../engine/types.ts';
import type { ClassRow, EnrollmentRow, RosterChange, RosterData, StudentRow } from '../../../storage/rosterTypes.ts';
import { EnrollSheet } from '../students/EnrollSheet.tsx';
import { StudentForm } from '../students/StudentForm.tsx';
import {
  CAPACITY,
  CLASS_WEEKDAYS,
  WEEKDAY_NAMES,
  classDisplayName,
  classHeaderParts,
  fitNames,
  nameCapacity,
  classHeadcount,
  classMembersOn,
  freeStandardSlots,
  type LengthOf,
  studentGradeLabel,
  timetableRange,
} from '../rosterModel.ts';
import { ClassForm } from './ClassForm.tsx';

type Range = { start: number; end: number };
/** 1분의 높이(px). CSS 변수 --u와 같은 값 */
const UNIT_PX = 1.8;
/** 분 → CSS 길이. --u = 1분의 높이 */
const px = (minutes: number) => `calc(${minutes} * var(--u))`;

export function TimetableGrid({ classes, asOf }: { classes: ClassRow[]; /** 이 날짜 기준 명단(반 편성 적용 후 "그날부터" 보기). 없으면 오늘 */ asOf?: string }) {
  const { roster } = useRoster();
  const today = asOf ?? todayStr();
  const todayWd = asOf ? -1 : weekdayOf(today);
  const lengthOf = useClassLengthOn(today);
  const range = timetableRange(classes, lengthOf);
  const [picked, setPicked] = useState<StudentRow | null>(null);
  const [newAt, setNewAt] = useState<{ weekday: Weekday; startTime: string } | null>(null);
  // 왼쪽 눈금은 정시(2·3·4·5)만. 숫자만 적는다
  const hours: number[] = [];
  for (let m = Math.ceil(range.start / 60) * 60; m < range.end; m += 60) hours.push(m);

  return (
    <>
      <div className="-mx-2 [--u:1.8px]">
        <div className="flex gap-0.5">
          <div className="w-4 shrink-0" />
          {CLASS_WEEKDAYS.map((wd) => (
            <div key={wd} className="flex min-w-0 flex-1 justify-center py-0.5">
              <span className={`border-b-2 px-1 text-[12.5px] leading-[18px] ${wd === todayWd ? 'border-pri font-extrabold text-pri' : 'border-transparent font-bold text-ink2'}`}>{WEEKDAY_NAMES[wd]}</span>
            </div>
          ))}
        </div>
        <div className="mt-0.5 flex gap-0.5">
          <div className="relative w-4 shrink-0" style={{ height: px(range.end - range.start) }}>
            {hours.map((m) => (
              <span key={m} className="absolute right-0.5 -translate-y-1/2 text-[10.5px] leading-none text-ink3" style={{ top: px(m - range.start) }}>
                {m / 60 > 12 ? m / 60 - 12 : m / 60}
              </span>
            ))}
          </div>
          {CLASS_WEEKDAYS.map((wd) => (
            <DayColumn
              key={wd}
              weekday={wd}
              classes={classes.filter((c) => c.weekday === wd)}
              range={range}
              roster={roster}
              today={today}
              lengthOf={lengthOf}
              onPick={setPicked}
              onEmpty={setNewAt}
            />
          ))}
        </div>
      </div>

      {picked && <StudentActions student={picked} onClose={() => setPicked(null)} />}
      {newAt && <ClassForm preset={newAt} onClose={() => setNewAt(null)} />}
    </>
  );
}

function DayColumn({
  weekday,
  classes,
  range,
  roster,
  today,
  lengthOf,
  onPick,
  onEmpty,
}: {
  weekday: Weekday;
  classes: ClassRow[];
  range: Range;
  roster: RosterData;
  today: string;
  lengthOf: LengthOf;
  onPick: (s: StudentRow) => void;
  onEmpty: (at: { weekday: Weekday; startTime: string }) => void;
}) {
  const free = freeStandardSlots(classes, lengthOf).filter((t) => toMinutes(t) >= range.start && toMinutes(t) + CLASS_MINUTES <= range.end);

  // 빈 곳을 누르면 그 위치의 시간(10분 단위로 내림)으로 반 추가
  const onBackground = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const unit = parseFloat(getComputedStyle(e.currentTarget).getPropertyValue('--u')) || 2;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const m = range.start + Math.floor(y / unit / 10) * 10;
    onEmpty({ weekday, startTime: fromMinutes(Math.min(m, range.end - CLASS_MINUTES)) });
  };

  return (
    <div
      className="relative min-w-0 flex-1 rounded-md border border-line2 bg-surface"
      style={{ height: px(range.end - range.start) }}
      onClick={onBackground}
    >
      {free.map((t) => (
        <button
          key={t}
          type="button"
          aria-label={`${WEEKDAY_NAMES[weekday]} ${t.replace(/^0/, '')} 반 추가`}
          onClick={() => onEmpty({ weekday, startTime: t })}
          className="absolute inset-x-0 rounded-md hover:bg-hover"
          style={{ top: px(toMinutes(t) - range.start), height: px(CLASS_MINUTES) }}
        />
      ))}
      {classes.map((c) => (
        <div key={c.id} className="absolute inset-x-0 px-px" style={{ top: px(toMinutes(c.startTime) - range.start), height: px(lengthOf(c)) }}>
          <ClassCell cls={c} roster={roster} today={today} minutes={lengthOf(c)} onPick={onPick} />
        </div>
      ))}
    </div>
  );
}

function ClassCell({ cls, roster, today, minutes, onPick }: { cls: ClassRow; roster: RosterData; today: string; minutes: number; onPick: (s: StudentRow) => void }) {
  const members = classMembersOn(roster, cls.id, today);
  const count = classHeadcount(roster, cls.id, today);
  const upcoming = roster.enrollments
    .filter((e) => e.classId === cls.id && e.startDate > today)
    .map((e) => roster.students.find((s) => s.id === e.studentId))
    .filter((s): s is StudentRow => Boolean(s && s.status !== 'left' && !members.some((m) => m.id === s.id)));
  const tone = gradeTone(classGradeCodeOn(cls, today));
  const head = classHeaderParts(cls, count, minutes);
  // 블록 안에 들어가는 이름 줄 수만큼만 보이고, 넘치면 마지막 줄에 "+N"(반쯤 잘린 글자 없음). "90분 수업" 줄은 아래에 한 줄 남긴다
  const rows = members.length + upcoming.length;
  const cap = nameCapacity(minutes * UNIT_PX - (head.long ? 14 : 0));
  const fit = fitNames(rows, cap);
  const shownMembers = members.slice(0, fit.shown);
  const shownUpcoming = upcoming.slice(0, Math.max(0, fit.shown - members.length));

  return (
    <div className={`relative h-full min-w-0 overflow-hidden rounded-[7px] border bg-surface ${TONE_EDGE[tone]}`}>
      <button
        type="button"
        onClick={() => navigate(`/roster/class/${cls.id}`)}
        className={`flex min-h-[18px] w-full items-center justify-between gap-0.5 px-1 py-px text-left ${TONE_HEAD[tone]}`}
        aria-label={`${classDisplayName(cls, today)} 반`}
      >
        <span className="text-[11px] font-extrabold">{head.time}</span>
        <span className={`text-[11px] font-extrabold ${count > CAPACITY ? 'text-danger' : 'text-ink2'}`}>{head.count}</span>
      </button>
      <ul className="px-1 py-px">
        {shownMembers.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onPick(s)} className="block h-4 w-full overflow-hidden text-left leading-4 tracking-[-0.5px] whitespace-nowrap hover:bg-hover">
              <NameParts name={s.name} size={13} subSize={9.5} className={s.needsReview ? 'text-[#7A4A00]' : ''} />
            </button>
          </li>
        ))}
        {shownUpcoming.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onPick(s)} className="block h-4 w-full truncate text-left text-[12px] leading-4 text-ink2 italic">
              +{splitMain(s.name)}
            </button>
          </li>
        ))}
        {fit.more > 0 && (
          <li>
            <button type="button" onClick={() => navigate(`/roster/class/${cls.id}`)} className="block h-4 w-full text-left text-[12px] leading-4 font-extrabold text-ink2" aria-label={`${fit.more}명 더 있음`}>
              +{fit.more}
            </button>
          </li>
        )}
      </ul>
      {head.long && <span className="absolute bottom-0.5 left-1 text-[10px] font-extrabold text-dev-ink">{head.long}</span>}
    </div>
  );
}

const splitMain = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** 이름을 눌렀을 때: 정보 수정 / 반 이동 / 학생 카드 */
function StudentActions({ student, onClose }: { student: StudentRow; onClose: () => void }) {
  const { roster } = useRoster();
  const today = todayStr();
  const [mode, setMode] = useState<'menu' | 'edit' | 'move' | 'date'>('menu');
  const s = roster.students.find((x) => x.id === student.id) ?? student;
  // 지금 다니는 반이 없고 앞으로 들어갈 배정만 있으면 "예정"
  const mine = roster.enrollments.filter((e) => e.studentId === s.id && (!e.endDate || e.endDate >= today));
  const upcoming = mine.some((e) => e.startDate <= today)
    ? null
    : (mine.sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null);
  const upcomingClass = upcoming ? roster.classes.find((c) => c.id === upcoming.classId) : null;

  if (mode === 'edit') return <StudentForm student={s} onClose={onClose} />;
  if (mode === 'move') return <EnrollSheet studentId={s.id} onClose={onClose} />;
  if (mode === 'date' && upcoming) return <StartDateSheet student={s} enrollment={upcoming} onClose={onClose} />;
  return (
    <BottomSheet title={`${s.name} · ${studentGradeLabel(s, today)}`} onClose={onClose}>
      <div className="space-y-2">
        {s.notice && <p className="rounded-xl bg-yellow-50 p-3 text-base">{s.notice}</p>}
        {upcoming && (
          <div className="space-y-2 rounded-xl bg-seg p-3">
            <p className="text-base">
              <b>{formatMd(upcoming.startDate)}</b>부터 {upcomingClass ? classDisplayName(upcomingClass, upcoming.startDate) : '이 반'}에 들어올 예정이에요.
            </p>
            <Button className="w-full" onClick={() => setMode('date')}>
              적용일 바꾸기
            </Button>
          </div>
        )}
        <Button variant="primary" className="w-full" onClick={() => setMode('edit')}>
          정보 수정
        </Button>
        <Button className="w-full" onClick={() => setMode('move')}>
          반 이동
        </Button>
        <Button
          className="w-full"
          onClick={() => {
            onClose();
            navigate(`/roster/student/${s.id}`);
          }}
        >
          학생 카드 전체 보기
        </Button>
      </div>
    </BottomSheet>
  );
}

/** '2026-11-11' → '11/11(수)' */
function formatMd(date: string) {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}(${WEEKDAY_NAMES[weekdayOf(date)]})`;
}

/** 들어올 예정인 배정의 적용일(시작일) 바꾸기. 첫 수업일이 같은 날로 들어가 있었으면 함께 옮긴다 */
function StartDateSheet({ student, enrollment, onClose }: { student: StudentRow; enrollment: EnrollmentRow; onClose: () => void }) {
  const { mutate } = useRoster();
  const [date, setDate] = useState(enrollment.startDate);
  const invalid = !date || (!!enrollment.endDate && date > enrollment.endDate);

  const save = async () => {
    if (invalid) return;
    const change: RosterChange = { upsert: { enrollments: [{ ...enrollment, startDate: date }] } };
    if (student.firstClassOn === enrollment.startDate) change.upsert!.students = [{ ...student, firstClassOn: date }];
    if (await mutate(change, '적용일을 바꿨어요')) onClose();
  };

  return (
    <BottomSheet title={`${student.name} 적용일 바꾸기`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="적용일" hint="이미 다니고 있으면 오늘이나 실제로 처음 온 날로 바꾸세요">
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Button variant="primary" className="w-full" disabled={invalid} onClick={() => void save()}>
          저장
        </Button>
      </div>
    </BottomSheet>
  );
}
