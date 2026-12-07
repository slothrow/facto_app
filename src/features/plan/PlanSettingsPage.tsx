// ⚙ 체험/보강 설정: 설정 탭의 체험/보강 묶음과 같은 줄 목록(PROMPTS_25). 주소 #/plan/settings
import { GroupScreen } from '../settings/SettingsHome.tsx';
import { SETTINGS_GROUPS } from '../settings/settingsModel.ts';

export function PlanSettingsPage() {
  return <GroupScreen group={SETTINGS_GROUPS[0]} />;
}
