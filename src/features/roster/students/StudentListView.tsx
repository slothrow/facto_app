// 학생 목록(시안 v3·v9): 위 검색칸 + [＋ 학생], 칩 [재원 n] [휴원 n], 2열 카드(이름 / 학년 칩 + 다니는 반 요약),
// 퇴원은 맨 아래 접힌 줄 "퇴원한 학생 n명 ›". 주소: #/roster/students, #/roster/students/import(가져오기)
import { useMemo, useState } from 'react';
import { navigate } from '../../../app/router.ts';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { TONE_EDGE, TONE_HEAD, gradeTone } from '../../../components/ClassChip.tsx';
import { NameParts } from '../../../components/NameParts.tsx';
import { ChevronRight, PlusIcon, SearchIcon } from '../../../components/icons.tsx';
import { Button, inputClass } from '../../../components/ui.tsx';
import { gradeCodeOn } from '../../../engine/grade.ts';
import type { StudentRow } from '../../../storage/rosterTypes.ts';
import { classSummaryOf, splitStudentsByStatus, studentGradeLabel } from '../rosterModel.ts';
import { ImportView } from './ImportView.tsx';
import { QuickAddSheet } from './QuickAddSheet.tsx';
import { matchesName } from './studentModel.ts';

export function StudentListView({ filterParam }: { filterParam?: string }) {
  if (filterParam === 'import') return <ImportView />;
  return <StudentList />;
}

type Tab = 'active' | 'paused';

function StudentList() {
  const { roster } = useRoster();
  const today = todayStr();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('active');
  const [adding, setAdding] = useState(false);
  const [showLeft, setShowLeft] = useState(false);

  const groups = useMemo(() => splitStudentsByStatus(roster.students.filter((s) => matchesName(s.name, query)), today), [roster.students, query, today]);
  const all = useMemo(() => splitStudentsByStatus(roster.students, today), [roster.students, today]);
  const shown = tab === 'active' ? groups.active : groups.paused;

  return (
    <div>
      <div className="mb-2.5 flex gap-2">
        <label className="relative block min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-3 left-3 h-5 w-5 text-ink3" />
          <input type="search" className={`${inputClass} pl-10`} placeholder="이름 찾기 (초성도 돼요)" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <Button variant="primary" className="flex shrink-0 items-center gap-1 px-3" onClick={() => setAdding(true)}>
          <PlusIcon className="h-5 w-5" /> 학생
        </Button>
      </div>

      <div className="mb-2.5 flex gap-2" role="tablist">
        {(
          [
            ['active', `재원 ${all.active.length}`],
            ['paused', `휴원 ${all.paused.length}`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-ctl border px-4 text-[14px] font-bold ${tab === id ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink2'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-ink2">{roster.students.length === 0 ? '아직 학생이 없어요. 위의 [학생]을 눌러 주세요.' : '찾는 학생이 없어요.'}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {shown.map((s) => (
            <li key={s.id}>
              <StudentCardButton s={s} today={today} summary={classSummaryOf(roster, s.id, today)} />
            </li>
          ))}
        </ul>
      )}

      {all.left.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowLeft((v) => !v)} aria-expanded={showLeft} className="flex min-h-12 w-full items-center justify-between rounded-box border border-line bg-surface px-4 text-[14px] font-bold text-ink2">
            <span>퇴원한 학생 {all.left.length}명</span>
            <ChevronRight className={`h-[18px] w-[18px] transition-transform ${showLeft ? 'rotate-90' : ''}`} />
          </button>
          {showLeft && (
            <ul className="mt-2 grid grid-cols-2 gap-2">
              {groups.left.map((s) => (
                <li key={s.id}>
                  <StudentCardButton s={s} today={today} summary="" muted />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button type="button" onClick={() => navigate('/roster/students/import')} className="mt-3 min-h-11 w-full text-center text-[14px] font-bold text-ink2 hover:bg-hover">
        붙여넣기로 한꺼번에 가져오기
      </button>

      {adding && <QuickAddSheet onClose={() => setAdding(false)} />}
    </div>
  );
}

function StudentCardButton({ s, today, summary, muted }: { s: StudentRow; today: string; summary: string; muted?: boolean }) {
  const tone = gradeTone(gradeCodeOn(s, today));
  return (
    <button
      type="button"
      onClick={() => navigate(`/roster/student/${s.id}`)}
      className={`flex min-h-[72px] w-full flex-col justify-center gap-1 rounded-box border border-line bg-surface px-3 py-2 text-left hover:bg-hover ${muted ? 'opacity-70' : ''}`}
    >
      <span className="flex min-w-0 items-center gap-1">
        <NameParts name={s.name} size={16} className="truncate" />
        {s.needsReview && <span className="shrink-0 rounded-md bg-[#FFF1D6] px-1 text-[11px] font-extrabold text-[#7A4A00]">확인</span>}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className={`inline-flex h-[22px] shrink-0 items-center rounded-lg border px-1.5 text-[12px] font-extrabold ${TONE_HEAD[tone]} ${TONE_EDGE[tone]}`}>{studentGradeLabel(s, today)}</span>
        <span className="truncate text-[13px] text-ink2">{summary || (muted ? '퇴원' : '반 없음')}</span>
      </span>
    </button>
  );
}
