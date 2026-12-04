// 시간표 탭. 상단 전환: [시간표] [학생] [대기자] [편성]. (빈자리 탭은 없앴다 — 예전 주소 #/roster/vacancy는 #/roster로 넘어간다)
// 주소: #/roster/classes, #/roster/students, #/roster/waitlist, #/roster/class/<id>, #/roster/student/<id>,
// #/roster/sim(시안 목록), #/roster/sim/<시안 id>, #/roster/sim/<시안 id>/apply, #/roster/sim-compare
// (주소에는 id만 넣는다. 이름은 넣지 않는다)
import { Suspense, lazy, type ReactNode } from 'react';
import { navigate } from '../../app/router.ts';
import { KidTableIcon } from '../../components/icons.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { ClassDetail } from './classes/ClassDetail.tsx';
import { ClassListView } from './classes/ClassListView.tsx';
import { StudentCard } from './students/StudentCard.tsx';
import { StudentListView } from './students/StudentListView.tsx';
import { WaitlistView } from './waitlist/WaitlistView.tsx';
import { ProgressImportView } from '../curriculum/ProgressImportView.tsx';
// 편성 화면(드래그 도구 포함)은 열 때만 불러온다(첫 화면 로딩을 가볍게)
const DraftEditor = lazy(() => import('../simulator/DraftEditor.tsx').then((m) => ({ default: m.DraftEditor })));
const DraftListView = lazy(() => import('../simulator/DraftListView.tsx').then((m) => ({ default: m.DraftListView })));
const CompareView = lazy(() => import('../simulator/CompareView.tsx').then((m) => ({ default: m.CompareView })));
const ApplyView = lazy(() => import('../simulator/ApplyView.tsx').then((m) => ({ default: m.ApplyView })));
import { VacancyView } from '../vacancy/VacancyView.tsx';

const SECTIONS = [
  { id: 'classes', label: '시간표' },
  { id: 'students', label: '학생' },
  { id: 'waitlist', label: '대기자' },
  { id: 'sim', label: '편성' },
] as const;

export function RosterPage({ params }: { params: string[] }) {
  const [view = 'classes', id, ...rest] = params;

  let section: (typeof SECTIONS)[number]['id'] = 'classes';
  let body: ReactNode;
  if (view === 'sim-compare') {
    section = 'sim';
    body = <CompareView />;
  } else if (view === 'sim' && id && rest[0] === 'apply') {
    section = 'sim';
    body = <ApplyView key={id} draftId={id} />;
  } else if (view === 'sim' && id) {
    section = 'sim';
    body = <DraftEditor key={id} draftId={id} />;
  } else if (view === 'sim') {
    section = 'sim';
    body = <DraftListView />;
  } else if (view === 'progress-import') {
    body = <ProgressImportView />;
  } else if (view === 'class' && id) {
    body = <ClassDetail classId={id} />;
  } else if (view === 'student' && id) {
    section = 'students';
    body = <StudentCard key={id} studentId={id} mode={rest[0]} />;
  } else if (view === 'students') {
    section = 'students';
    body = <StudentListView filterParam={id} />;
  } else if (view === 'vacancy') {
    body = <VacancyView />;
  } else if (view === 'waitlist') {
    section = 'waitlist';
    body = <WaitlistView itemId={id} mode={rest[0]} />;
  } else {
    body = <ClassListView mode={id} />;
  }

  const top = ['classes', 'students', 'waitlist', 'sim'].includes(view) && !(view === 'sim' && id);
  return (
    <div className="space-y-4">
      {top && (
        <PageHeader
          title="시간표"
          shortcut={{ label: '하린시간표', onClick: () => navigate('/harin'), icon: <KidTableIcon className="h-[18px] w-[18px]" />, tone: 'harin' }}
          onGear={() => navigate('/settings')}
        />
      )}
      <div role="tablist" className="grid grid-cols-4 gap-1 rounded-2xl bg-seg/70 p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            onClick={() => navigate(`/roster/${s.id}`)}
            className={`h-11 rounded-xl text-[15px] font-semibold md:text-base ${
              section === s.id ? 'bg-white text-pri shadow-sm' : 'text-ink2'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <Suspense fallback={<p className="py-8 text-center text-base text-ink3">불러오는 중…</p>}>{body}</Suspense>
    </div>
  );
}
