// 브리핑 아이 목록에서 이름을 길게 눌러 결석 표시·해제(SPEC_students 14.2).
// 결석을 표시하면 "보강 잡을까요?" 바텀시트가 이어서 뜬다. 출석 화면과 같은 저장(absences)을 쓴다.
import { useRef, useState, type PointerEvent } from 'react';
import { useRoster } from '../../app/RosterContext.tsx';
import { ConfirmDialog } from '../../components/ui.tsx';
import { isAbsent, toggleAbsence } from '../attendance/attendanceModel.ts';
import { MakeupSuggestSheet } from '../makeup/MakeupSuggestSheet.tsx';
import type { AbsenceRef } from '../makeup/makeupSuggest.ts';

const HOLD_MS = 500;

export interface LongPressProps {
  onPointerDown: (e: PointerEvent) => void;
  onPointerUp: () => void;
  onPointerLeave: () => void;
  onPointerCancel: () => void;
  onPointerMove: (e: PointerEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

export function useAbsenceMark(date: string, classId: string) {
  const { roster, mutate } = useRoster();
  const [asking, setAsking] = useState<string | null>(null);
  const [suggest, setSuggest] = useState<AbsenceRef | null>(null);
  const timer = useRef<{ id: number; x: number; y: number } | null>(null);

  const cancel = () => {
    if (timer.current) window.clearTimeout(timer.current.id);
    timer.current = null;
  };

  /** 아이 이름 줄에 펼쳐 쓰는 길게 누르기(PC는 오른쪽 클릭) */
  const bind = (studentId: string): LongPressProps => ({
    onPointerDown: (e) => {
      cancel();
      timer.current = { x: e.clientX, y: e.clientY, id: window.setTimeout(() => setAsking(studentId), HOLD_MS) };
    },
    onPointerMove: (e) => {
      const t = timer.current;
      if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e) => {
      e.preventDefault();
      cancel();
      setAsking(studentId);
    },
  });

  const student = asking ? roster.students.find((s) => s.id === asking) : undefined;
  const absent = asking ? isAbsent(roster, date, classId, asking) : false;

  const dialog = (
    <>
      {asking && student && (
        <ConfirmDialog
          title={absent ? `${student.name}를 출석으로 바꿀까요?` : `${student.name}를 결석으로 표시할까요?`}
          body={absent ? '결석 표시를 지워요.' : '결석으로 표시하면 보강 추천이 이어서 떠요.'}
          confirmLabel={absent ? '출석으로' : '결석 표시'}
          danger={!absent}
          onCancel={() => setAsking(null)}
          onConfirm={async () => {
            const id = asking;
            setAsking(null);
            const ok = await mutate(toggleAbsence(roster, date, classId, id), absent ? '출석으로 바꿨어요' : '결석으로 표시했어요');
            if (ok && !absent) setSuggest({ date, classId, studentId: id });
          }}
        />
      )}
      {suggest && <MakeupSuggestSheet absence={suggest} onClose={() => setSuggest(null)} />}
    </>
  );

  return { bind, dialog };
}
