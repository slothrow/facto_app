// ⚙ 체험/보강 설정: 공휴일 · 휴원 · 행사(한 화면 3구역) + 요일반 시작점 · 안내 달력 기본 문구. 설정 탭의 같은 묶음과 같은 화면 부품이다.
import { navigate } from '../../app/router.ts';
import { ChevronLeft } from '../../components/icons.tsx';
import { MakeupHoursSection } from '../makeup/MakeupHoursSection.tsx';
import { AnchorsSection, ClosuresSection, HolidaysSection, NoticeSection } from '../settings/SettingsPage.tsx';

export function PlanSettingsPage() {
  return (
    <div>
      <header className="mb-2 flex min-h-11 items-center gap-1">
        <button type="button" onClick={() => navigate('/plan')} aria-label="체험/보강으로 돌아가기" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
          <ChevronLeft className="h-[22px] w-[22px]" />
        </button>
        <h1 className="text-[24px] font-extrabold tracking-[-0.4px]">체험/보강 설정</h1>
      </header>
      <div className="space-y-4">
        <HolidaysSection />
        <ClosuresSection kind="closed" />
        <ClosuresSection kind="event" />
        <MakeupHoursSection />
        <AnchorsSection />
        <NoticeSection />
      </div>
    </div>
  );
}
