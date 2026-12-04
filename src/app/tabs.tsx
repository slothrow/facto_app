// 하단 탭 설정. 새 탭은 이 배열에 한 줄 추가하면 된다.
// 학사운영 앱 개편 1차(PROMPTS_18): 체험/보강 · 브리핑 · 시간표 · 앱개선 · 설정 (할 일 탭은 없앴다. 데이터는 그대로)
import { Suspense, lazy, type ComponentType, type ReactNode } from 'react';

// 안내 달력(이미지 도구 포함)은 열 때만 불러온다
const ExportPage = lazy(() => import('../features/export/ExportPage.tsx').then((m) => ({ default: m.ExportPage })));
import { CalendarIcon, ChatIcon, GearIcon, HammerIcon, TableIcon } from '../components/icons.tsx';
import { BriefingPage } from '../features/briefing/BriefingPage.tsx';
import { DevPage } from '../features/dev/DevPage.tsx';
import { PlanPage } from '../features/plan/PlanPage.tsx';
import { PlanSettingsPage } from '../features/plan/PlanSettingsPage.tsx';
import { RosterPage } from '../features/roster/RosterPage.tsx';
import { SettingsPage } from '../features/settings/SettingsPage.tsx';
import { HarinPage } from '../features/harin/HarinPage.tsx';

export interface TabDef {
  /** 주소의 첫 부분. 예: #/plan */
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** params = 주소의 나머지 부분. 예: #/plan/2027-01 → ['2027-01'] */
  render: (params: string[]) => ReactNode;
  /** 하단 탭에 안 보이는 화면. 이 탭이 선택된 것처럼 표시한다 */
  hiddenUnder?: string;
  /** 하단 탭·도움말 없이 화면 전체를 쓴다(하린이 시간표) */
  fullScreen?: boolean;
}

const Loading = () => <p className="py-8 text-center text-[15px] text-ink3">불러오는 중…</p>;

export const TABS: TabDef[] = [
  {
    id: 'plan',
    label: '체험/보강',
    icon: CalendarIcon,
    render: ([a, b]) => (a === 'settings' ? <PlanSettingsPage /> : <PlanPage month={a} date={b} />),
  },
  { id: 'briefing', label: '브리핑', icon: ChatIcon, render: (params) => <BriefingPage params={params} /> },
  { id: 'roster', label: '시간표', icon: TableIcon, render: (params) => <RosterPage params={params} /> },
  { id: 'dev', label: '앱개선', icon: HammerIcon, render: () => <DevPage /> },
  { id: 'settings', label: '설정', icon: GearIcon, render: (params) => <SettingsPage params={params} /> },
  {
    id: 'export',
    label: '안내 달력',
    icon: CalendarIcon,
    hiddenUnder: 'plan',
    render: () => (
      <Suspense fallback={<Loading />}>
        <ExportPage />
      </Suspense>
    ),
  },
  { id: 'harin', label: '하린', icon: CalendarIcon, hiddenUnder: 'roster', fullScreen: true, render: () => <HarinPage /> },
];
