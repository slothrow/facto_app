// 한 페이지 주간 시간표(시안 v6 A안·v7·v9): 월~금 × 1:30~6:20. 반은 시작 시간에 맞춰 10분 단위로 위치를 잡는다.
// - 반 머리줄 = 시작 시간 + 인원("5:40 4/4"), 연한 학년 바탕 + 같은 계열 1px 테두리. 왼쪽 색 줄 없음. 학년 이름은 머리줄에 쓰지 않는다(색 + 범례).
// - 이름 13px 굵게, "박선우 초3"의 구분 글자는 9.5px 보조색. 빈자리는 빈 줄(글자 없음)
// - 50분이 아닌 반은 블록 길이대로 + 아래 작은 "90분 수업"
// - 눈금 16px(숫자만), 폰 좌우 여백 6px, 요일 사이 2px. PC도 폰과 같은 크기(가운데 640px 칸 안)
// - 이름 탭 → 시트(정보 수정 / 반 이동 / 학생 카드), 반 머리 탭 → 반 시트, 빈 곳 탭 → 그 요일·시간(10분 단위)으로 반 추가
import { useState } from 'react';
import { navigate } from '../../../app/router.ts';
import { useAppData } from '../../../app/AppDataContext.tsx';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { BottomSheet, Button, Field, inputClass } from '../../../components/ui.tsx';
import { useClassLengthOn } from '../../../app/courseMonth.ts';
import { fromMinutes, toMinutes } from '../../../engine/classTime.ts';
import { weekdayOf } from '../../../engine/dates.ts';
import { classGradeCodeOn } from '../../../engine/grade.ts';
import type { Weekday } from '../../../engine/types.ts';
import type { ClassRow, EnrollmentRow, RosterChange, StudentRow } from '../../../storage/rosterTypes.ts';
import { ClassBoard, type BoardClass } from '../board/ClassBoard.tsx';
import { MoveConfirm } from '../board/MoveConfirm.tsx';
import { slotIsFree } from '../board/moveClass.ts';
import { EnrollSheet } from '../students/EnrollSheet.tsx';
import { StudentForm } from '../students/StudentForm.tsx';
import { WEEKDAY_NAMES, classDisplayName, classHeadcount, classMembersOn, freeStandardSlots, studentGradeLabel, timetableRange } from '../rosterModel.ts';
import { ClassForm } from './ClassForm.tsx';

export function TimetableGrid({ classes, asOf }: { classes: ClassRow[]; /** 이 날짜 기준 명단(반 편성 적용 후 "그날부터" 보기). 없으면 오늘 */ asOf?: string }) {
  const { roster, mutate } = useRoster();
  const { showToast } = useAppData();
  const real = todayStr();
  const today = asOf ?? real;
  const todayWd = asOf ? -1 : weekdayOf(today);
  const lengthOf = useClassLengthOn(today);
  const range = timetableRange(classes, lengthOf);
  const [picked, setPicked] = useState<StudentRow | null>(null);
  const [newAt, setNewAt] = useState<{ weekday: Weekday; startTime: string } | null>(null);
  const [moving, setMoving] = useState<{ id: string; weekday: Weekday; startTime: string } | null>(null);

  const boardClasses: BoardClass[] = classes.map((c) => {
    const members = classMembersOn(roster, c.id, today);
    const upcoming = roster.enrollments
      .filter((e) => e.classId === c.id && e.startDate > today)
      .map((e) => roster.students.find((s) => s.id === e.studentId))
      .filter((s): s is StudentRow => Boolean(s && s.status !== 'left' && !members.some((m) => m.id === s.id)));
    return {
      id: c.id,
      weekday: c.weekday,
      startTime: c.startTime,
      minutes: lengthOf(c),
      gradeCode: classGradeCodeOn(c, today),
      count: classHeadcount(roster, c.id, today),
      names: [
        ...members.map((s) => ({ key: s.id, text: s.name, review: s.needsReview })),
        ...upcoming.map((s) => ({ key: `up-${s.id}`, text: s.name, upcoming: true })),
      ],
    };
  });
  const byId = new Map(classes.map((c) => [c.id, c]));
  const othersOf = (id: string, wd: Weekday) =>
    classes.filter((c) => c.id !== id && c.weekday === wd).map((c) => ({ startMin: toMinutes(c.startTime), minutes: lengthOf(c) }));

  // 끌어 놓기: 겹치면 확인 없이 원래 자리로, 아니면 확인 시트
  const onDrop = (id: string, wd: Weekday, startMin: number) => {
    const c = byId.get(id);
    if (!c || asOf) return;
    const startTime = fromMinutes(startMin);
    if (c.weekday === wd && c.startTime === startTime) return;
    if (!slotIsFree(othersOf(id, wd), startMin, lengthOf(c))) {
      showToast('다른 반과 겹쳐요');
      return;
    }
    setMoving({ id, weekday: wd, startTime });
  };

  return (
    <>
      <ClassBoard
        classes={boardClasses}
        range={range}
        todayWd={todayWd}
        freeSlots={(wd) => freeStandardSlots(classes.filter((c) => c.weekday === wd), lengthOf)}
        onClassClick={(id) => navigate(`/roster/class/${id}`)}
        onName={(_id, n) => {
          const s = roster.students.find((x) => x.id === n.key.replace(/^up-/, ''));
          if (s) setPicked(s);
        }}
        onEmpty={(weekday, startMin) => setNewAt({ weekday, startTime: fromMinutes(startMin) })}
        onDrop={asOf ? undefined : onDrop}
        resolveDrop={(id, wd, startMin) => {
          const c = byId.get(id);
          return c && slotIsFree(othersOf(id, wd), startMin, lengthOf(c)) ? startMin : null;
        }}
        labelOf={(c) => `${WEEKDAY_NAMES[c.weekday]} ${c.startTime} 반`}
      />

      {picked && <StudentActions student={picked} onClose={() => setPicked(null)} />}
      {newAt && <ClassForm preset={newAt} onClose={() => setNewAt(null)} />}
      {moving && byId.get(moving.id) && (
        <MoveConfirm
          cls={byId.get(moving.id)!}
          to={moving}
          today={real}
          onClose={() => setMoving(null)}
          onDone={async (change) => {
            const ok = await mutate(change, '시간표를 옮겼어요');
            if (ok) setMoving(null);
          }}
          minutes={lengthOf}
        />
      )}
    </>
  );
}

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
