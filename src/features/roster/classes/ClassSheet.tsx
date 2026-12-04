// 반 시트(시간표에서 반을 누르면, 페이지 이동 없음): 머리("화 3:30반" + 학년 칩 + "3:30~4:20 · 3/4명 · 진도 A8-4")
// → 학생(이름 + 반 옮기기·빼기, ＋ 학생 넣기·＋ 새 학생) → 이 반(반 정보 고치기 · 진도 맞추기 · 맞는 대기자 · 폐반하기).
import { useMemo, useState, type ReactNode } from 'react';
import { useAppData } from '../../../app/AppDataContext.tsx';
import { useClassLengthOn } from '../../../app/courseMonth.ts';
import { navigate } from '../../../app/router.ts';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { TONE_EDGE, TONE_HEAD, gradeTone } from '../../../components/ClassChip.tsx';
import { ChevronRight } from '../../../components/icons.tsx';
import { BottomSheet, Button, ConfirmDialog, Field, SectionLabel, inputClass } from '../../../components/ui.tsx';
import { shortTime, isClassActive } from '../../../engine/classTime.ts';
import { classGradeCodeOn } from '../../../engine/grade.ts';
import { formatProgress } from '../../../engine/curriculum.ts';
import { ClassProgress } from '../../curriculum/ClassProgress.tsx';
import { classProgressNow, curriculumOf, currentSessionByWeekday } from '../../curriculum/curriculumModel.ts';
import { CAPACITY, WEEKDAY_NAMES, classEndTime, classGradeLabel, classHeadcount } from '../rosterModel.ts';
import { waitlistMatchesForClass } from '../waitlist/waitlistModel.ts';
import { ClassForm } from './ClassForm.tsx';
import { ClassMembers } from './ClassMembers.tsx';

export function ClassSheet({ classId, onClose }: { classId: string; onClose: () => void }) {
  const { data } = useAppData();
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const cls = roster.classes.find((c) => c.id === classId);
  const lengthOf = useClassLengthOn(today);
  const current = useMemo(() => currentSessionByWeekday(data, today), [data, today]);
  const [sub, setSub] = useState<'form' | 'progress' | 'close' | null>(null);
  const [closeDate, setCloseDate] = useState(today);

  if (!cls) {
    return (
      <BottomSheet title="반을 찾을 수 없어요" onClose={onClose}>
        <Button className="w-full" onClick={onClose}>
          닫기
        </Button>
      </BottomSheet>
    );
  }
  const active = isClassActive(cls, today);
  const count = classHeadcount(roster, cls.id, today);
  const tone = gradeTone(classGradeCodeOn(cls, today));
  const now = classProgressNow(roster, cls, current);
  const progress = now.progress.kind === 'unset' ? '진도 미정' : `진도 ${formatProgress(now.progress, curriculumOf(data))}`;
  const waiting = waitlistMatchesForClass(roster, cls, today).length;
  const end = classEndTime(cls, lengthOf);

  return (
    <BottomSheet
      title={
        <>
          {WEEKDAY_NAMES[cls.weekday]} {shortTime(cls.startTime)}반
          <span className={`inline-flex h-6 items-center rounded-lg border px-2 text-[12px] font-extrabold ${TONE_HEAD[tone]} ${TONE_EDGE[tone]}`}>{classGradeLabel(cls, today)}</span>
        </>
      }
      onClose={onClose}
    >
      <p className="-mt-1 mb-1 text-[14px] text-ink2">
        {shortTime(cls.startTime)}~{shortTime(end)} · {count}/{CAPACITY}명 · {progress}
        {!active && cls.closedOn && ` · ${cls.closedOn} 폐반`}
      </p>
      {cls.memo && <p className="mb-1 whitespace-pre-wrap text-[14px] text-ink2">{cls.memo}</p>}

      <SectionLabel>학생</SectionLabel>
      <ClassMembers cls={cls} />

      <SectionLabel>이 반</SectionLabel>
      <div className="divide-y divide-line2 border-y border-line2">
        <SheetRow onClick={() => setSub('form')}>반 정보 고치기</SheetRow>
        <SheetRow onClick={() => setSub('progress')}>진도 맞추기</SheetRow>
        {waiting > 0 && <SheetRow onClick={() => navigate(`/roster/waitlist/class/${cls.id}`)}>이 반 맞는 대기자 {waiting}명</SheetRow>}
        {active ? (
          <SheetRow onClick={() => setSub('close')} danger>
            폐반하기
          </SheetRow>
        ) : (
          <SheetRow onClick={() => void mutate({ upsert: { classes: [{ ...cls, closedOn: null }] } }, '반을 다시 운영해요')}>폐반 취소(다시 운영)</SheetRow>
        )}
      </div>

      {sub === 'form' && <ClassForm initial={cls} onClose={() => setSub(null)} />}
      {sub === 'progress' && (
        <BottomSheet title="진도 맞추기" onClose={() => setSub(null)}>
          <ClassProgress cls={cls} />
        </BottomSheet>
      )}
      {sub === 'close' && (
        <ConfirmDialog
          title="폐반할까요?"
          body={
            <div className="space-y-3">
              <p>반은 지우지 않고 폐반으로 남겨요.</p>
              {count > 0 && <p className="font-bold text-danger">학생 {count}명이 아직 있어요.</p>}
              <Field label="폐반일(이 날부터 수업 없음)">
                <input type="date" className={inputClass} value={closeDate} onChange={(e) => setCloseDate(e.target.value)} />
              </Field>
            </div>
          }
          confirmLabel="폐반"
          danger
          onCancel={() => setSub(null)}
          onConfirm={async () => {
            setSub(null);
            await mutate({ upsert: { classes: [{ ...cls, closedOn: closeDate || today }] } }, '폐반했어요');
          }}
        />
      )}
    </BottomSheet>
  );
}

function SheetRow({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-[50px] w-full items-center justify-between text-left text-[15px] font-bold hover:bg-hover ${danger ? 'text-danger' : 'text-ink2'}`}>
      <span>{children}</span>
      <ChevronRight className="h-[18px] w-[18px]" />
    </button>
  );
}
