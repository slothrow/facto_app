// 시간표 탭. 선택 메뉴: [시간표] [학생] [대기자 n] [반편성]. 진도 가져오기는 ⚙ 시간표 설정에서 연다.
// 주소: #/roster/classes, #/roster/students, #/roster/waitlist, #/roster/sim(반편성 연습판), #/roster/class/<id>(반 시트가 열린 시간표), #/roster/student/<id>, #/roster/progress-import
// 예전 #/roster/sim/<id>·/apply·sim-compare는 router.redirectFor가 #/roster/sim으로 넘긴다
// (주소에는 id만 넣는다. 이름은 넣지 않는다)
import { Suspense, lazy, type ReactNode } from 'react';
import { navigate } from '../../app/router.ts';
import { backTarget } from '../settings/origin.ts';
import { useRoster } from '../../app/RosterContext.tsx';
import { ChevronLeft, KidTableIcon } from '../../components/icons.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { ProgressImportView } from '../curriculum/ProgressImportView.tsx';
import { ClassListView } from './classes/ClassListView.tsx';
import { ClassSheet } from './classes/ClassSheet.tsx';
import { StudentCard } from './students/StudentCard.tsx';
import { StudentListView } from './students/StudentListView.tsx';
import { OPEN_STAGES } from './waitlist/waitlistModel.ts';
import { WaitlistView } from './waitlist/WaitlistView.tsx';
// 반편성 연습판(PROMPTS_26)은 열 때만 불러온다(첫 화면 로딩을 가볍게)
const BoardEditor = lazy(() => import('../simulator/BoardEditor.tsx').then((m) => ({ default: m.BoardEditor })));
import { VacancyView } from '../vacancy/VacancyView.tsx';

type Section = 'classes' | 'students' | 'waitlist' | 'sim';

export function RosterPage({ params }: { params: string[] }) {
  const [view = 'classes', id, ...rest] = params;
  const { roster } = useRoster();

  let section: Section | null = 'classes';
  let body: ReactNode;
  let sheet: ReactNode = null;
  let back: string | null = null;
  if (view === 'sim') {
    section = 'sim';
    body = <BoardEditor />;
  } else if (view === 'progress-import') {
    section = null;
    back = '진도 가져오기';
    body = <ProgressImportView />;
  } else if (view === 'class' && id) {
    body = <ClassListView />;
    sheet = <ClassSheet key={id} classId={id} onClose={() => navigate('/roster/classes')} />;
  } else if (view === 'student' && id) {
    section = null;
    body = <StudentCard key={id} studentId={id} mode={rest[0]} />;
  } else if (view === 'students') {
    section = 'students';
    body = <StudentListView filterParam={id} />;
  } else if (view === 'vacancy') {
    // 빈자리 화면은 시간표 아래 숫자·반 시트로 대신한다(주소만 남겨 둔다)
    section = null;
    back = '빈자리';
    body = <VacancyView />;
  } else if (view === 'waitlist') {
    section = 'waitlist';
    body = <WaitlistView itemId={id} mode={rest[0]} />;
  } else {
    body = <ClassListView mode={id} />;
  }

  const waiting = roster.waitlist.filter((w) => OPEN_STAGES.includes(w.stage)).length;
  const top = section !== null && !(view === 'waitlist' && id === 'class');

  return (
    <div className="space-y-3">
      {top && (
        <>
          <PageHeader
            title="시간표"
            shortcut={{ label: '하린시간표', onClick: () => navigate('/harin'), icon: <KidTableIcon className="h-[18px] w-[18px]" />, tone: 'harin' }}
            onGear={() => navigate('/settings/roster')}
          />
          <Segmented<Section>
            value={section!}
            onChange={(s) => navigate(`/roster/${s}`)}
            options={[
              { id: 'classes', label: '시간표' },
              { id: 'students', label: '학생' },
              { id: 'waitlist', label: '대기자', count: waiting },
              { id: 'sim', label: '반편성' },
            ]}
          />
        </>
      )}
      {back && (
        <header className="flex min-h-11 items-center gap-1">
          <button type="button" onClick={() => navigate(backTarget('/settings/roster'))} aria-label="설정으로 돌아가기" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
            <ChevronLeft className="h-[22px] w-[22px]" />
          </button>
          <h1 className="text-[24px] font-extrabold tracking-[-0.4px]">{back}</h1>
        </header>
      )}
      <Suspense fallback={<p className="py-8 text-center text-[15px] text-ink3">불러오는 중…</p>}>{body}</Suspense>
      {sheet}
    </div>
  );
}
