// 설정 탭(PROMPTS_25): 한 줄 = 한 화면. 주소 하나가 화면 하나다.
//   #/settings                  → 설정 홈(묶음 5개)
//   #/plan/settings · #/settings/briefing · #/settings/roster → 탭 ⚙의 줄 목록(설정 홈의 같은 묶음과 같은 줄)
//   #/settings/holidays · closures · makeup-hours · anchors · notice      (체험/보강)
//   #/settings/curriculum · call-names                                    (브리핑; 문구 관리는 #/briefing/texts)
//   #/settings/hours · import                                             (시간표; 시뮬레이터는 #/roster/sim)
//   #/settings/me · academy-info · account · backup
import type { ReactNode } from 'react';
import { AnchorsPage } from './AnchorsPage.tsx';
import { ClosuresPage } from './ClosuresPage.tsx';
import { HolidaysPage } from './HolidaysPage.tsx';
import { SettingsHome, GroupScreen } from './SettingsHome.tsx';
import {
  AcademyInfoPage,
  AccountPage,
  BackupPage,
  CallNamesPage,
  CurriculumPage,
  HoursPage,
  ImportPage,
  MakeupHoursPage,
  MePage,
  NoticePage,
} from './SettingsScreens.tsx';
import { SETTINGS_GROUPS } from './settingsModel.ts';

const SCREENS: Record<string, () => ReactNode> = {
  holidays: () => <HolidaysPage />,
  closures: () => <ClosuresPage />,
  'makeup-hours': () => <MakeupHoursPage />,
  anchors: () => <AnchorsPage />,
  notice: () => <NoticePage />,
  curriculum: () => <CurriculumPage />,
  'call-names': () => <CallNamesPage />,
  hours: () => <HoursPage />,
  import: () => <ImportPage />,
  me: () => <MePage />,
  'academy-info': () => <AcademyInfoPage />,
  account: () => <AccountPage />,
  backup: () => <BackupPage />,
};

export function SettingsPage({ params = [] }: { params?: string[] }) {
  const [screen] = params;
  const group = SETTINGS_GROUPS.find((g) => g.gearPath === `/settings/${screen}`);
  if (group) return <GroupScreen group={group} />;
  const render = screen ? SCREENS[screen] : undefined;
  return render ? render() : <SettingsHome />;
}
