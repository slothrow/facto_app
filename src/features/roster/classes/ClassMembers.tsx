// 반 시트의 학생 목록: 이름 + [반 옮기기 · 빼기], 이름을 누르면 학생 정보. [＋ 학생 넣기](이미 다른 반에 있는 학생도 가능) [＋ 새 학생].
// 들어올 예정인 배정(다음 달부터 올 학생)도 따로 보여 준다.
import { useState } from 'react';
import { navigate } from '../../../app/router.ts';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { NameParts } from '../../../components/NameParts.tsx';
import { ChevronRight, PlusIcon } from '../../../components/icons.tsx';
import { BottomSheet, Button, inputClass } from '../../../components/ui.tsx';
import { isClassActive } from '../../../engine/classTime.ts';
import { shortDateKo } from '../../../engine/timeFmt.ts';
import type { ClassRow, StudentRow } from '../../../storage/rosterTypes.ts';
import { EnrollSheet } from '../students/EnrollSheet.tsx';
import { QuickAddSheet } from '../students/QuickAddSheet.tsx';
import { UnenrollDialog } from '../students/StudentCard.tsx';
import { matchesName } from '../students/studentModel.ts';
import { classDisplayName, classMembersOn, classSummaryOf } from '../rosterModel.ts';

export function ClassMembers({ cls }: { cls: ClassRow }) {
  const { roster } = useRoster();
  const today = todayStr();
  const members = classMembersOn(roster, cls.id, today);
  const upcoming = roster.enrollments
    .filter((e) => e.classId === cls.id && e.startDate > today)
    .map((e) => ({ e, s: roster.students.find((s) => s.id === e.studentId) }))
    .filter((x): x is { e: (typeof x)['e']; s: StudentRow } => Boolean(x.s && x.s.status !== 'left'));
  const leaving = new Map(roster.enrollments.filter((e) => e.classId === cls.id && e.endDate && e.endDate >= today).map((e) => [e.studentId, e.endDate!]));
  const [picking, setPicking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [enrollId, setEnrollId] = useState<string | null>(null);
  const [moveId, setMoveId] = useState<string | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [rowId, setRowId] = useState<string | null>(null);
  const rowStudent = rowId ? roster.students.find((x) => x.id === rowId) : undefined;
  const active = isClassActive(cls, today);

  return (
    <div>
      {members.length === 0 ? (
        <p className="mb-2 text-[15px] text-ink2">학생이 없어요.</p>
      ) : (
        <ul className="mb-2 divide-y divide-line2">
          {members.map((s) => (
            <li key={s.id}>
              {/* 학생 줄은 이름 + ›만. 누르면 작은 시트(학생 정보 / 다른 반으로 옮기기 / 이 반에서 빼기) */}
              <button type="button" onClick={() => setRowId(s.id)} className="flex min-h-12 w-full items-center gap-1 text-left hover:bg-hover">
                <span className="flex min-w-0 flex-1 items-center gap-1">
                  <NameParts name={s.name} size={16} />
                  {leaving.has(s.id) && <span className="text-[13px] text-ink2">{shortDateKo(leaving.get(s.id)!, today)}까지</span>}
                </span>
                <ChevronRight className="h-[18px] w-[18px] shrink-0 text-ink3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {upcoming.length > 0 && (
        <div className="mb-2">
          <h3 className="mb-1 text-[13px] font-extrabold text-ink2">들어올 예정</h3>
          <ul>
            {upcoming.map(({ e, s }) => (
              <li key={e.id}>
                <button type="button" onClick={() => navigate(`/roster/student/${s.id}`)} className="min-h-11 text-left text-[15px]">
                  <NameParts name={s.name} size={15} /> <span className="text-[13px] text-ink2">{shortDateKo(e.startDate, today)}부터</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {active && (
        <div className="flex gap-2">
          <Button className="flex flex-1 items-center justify-center gap-1" onClick={() => setPicking(true)}>
            <PlusIcon className="h-[18px] w-[18px]" /> 학생 넣기
          </Button>
          <Button className="flex flex-1 items-center justify-center gap-1" onClick={() => setCreating(true)}>
            <PlusIcon className="h-[18px] w-[18px]" /> 새 학생
          </Button>
        </div>
      )}

      {picking && (
        <StudentPicker
          cls={cls}
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false);
            setEnrollId(id);
          }}
        />
      )}
      {creating && <QuickAddSheet presetClassId={cls.id} onClose={() => setCreating(false)} />}
      {/* 이미 다른 반에 있는 학생도 넣을 수 있다: 다른 반 배정은 그대로 두고 이 반을 하나 더 */}
      {enrollId && <EnrollSheet studentId={enrollId} presetClassId={cls.id} keepOthers onClose={() => setEnrollId(null)} />}
      {rowStudent && (
        <BottomSheet title={<NameParts name={rowStudent.name} size={20} subSize={13} />} onClose={() => setRowId(null)}>
          <div className="divide-y divide-line2 border-y border-line2">
            <button type="button" className="flex min-h-[50px] w-full items-center text-left text-[15px] font-bold text-ink2 hover:bg-hover" onClick={() => navigate(`/roster/student/${rowStudent.id}`)}>
              학생 정보
            </button>
            {active && (
              <button type="button" className="flex min-h-[50px] w-full items-center text-left text-[15px] font-bold text-ink2 hover:bg-hover" onClick={() => { setMoveId(rowStudent.id); setRowId(null); }}>
                다른 반으로 옮기기
              </button>
            )}
            {active && (
              <button type="button" className="flex min-h-[50px] w-full items-center text-left text-[15px] font-bold text-danger hover:bg-hover" onClick={() => { setRemoveId(rowStudent.id); setRowId(null); }}>
                이 반에서 빼기
              </button>
            )}
          </div>
        </BottomSheet>
      )}
      {moveId && <EnrollSheet studentId={moveId} fromClassId={cls.id} onClose={() => setMoveId(null)} />}
      {removeId && <UnenrollDialog studentId={removeId} classId={cls.id} onClose={() => setRemoveId(null)} />}
    </div>
  );
}

function StudentPicker({ cls, onClose, onPick }: { cls: ClassRow; onClose: () => void; onPick: (id: string) => void }) {
  const { roster } = useRoster();
  const today = todayStr();
  const [q, setQ] = useState('');
  const list = roster.students
    .filter((s) => s.status !== 'left' && matchesName(s.name, q))
    // 이 반에 이미 있는 학생만 뺀다(다른 반에 있어도 넣을 수 있다)
    .filter((s) => !roster.enrollments.some((e) => e.studentId === s.id && e.classId === cls.id && (!e.endDate || e.endDate >= today)))
    .sort((a, b) => Number(classSummaryOf(roster, a.id, today) !== '') - Number(classSummaryOf(roster, b.id, today) !== '') || a.name.localeCompare(b.name, 'ko'));

  return (
    <BottomSheet title={`${classDisplayName(cls, today)}에 넣을 학생`} onClose={onClose}>
      <input className={`${inputClass} mb-3`} placeholder="이름 찾기 (초성도 돼요)" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="divide-y divide-line2">
        {list.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onPick(s.id)} className="flex min-h-12 w-full items-center gap-2 text-left hover:bg-hover">
              <NameParts name={s.name} size={16} />
              <span className="ml-auto text-[13px] text-ink2">{classSummaryOf(roster, s.id, today) || '반 없음'}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-4 text-center text-[15px] text-ink2">넣을 수 있는 학생이 없어요.</li>}
      </ul>
    </BottomSheet>
  );
}
