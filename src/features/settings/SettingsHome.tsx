// 설정 홈과 탭 ⚙ 묶음 화면(PROMPTS_25): 한 줄 = 한 화면, 줄 아래에 지금 값 요약. ⚙ 묶음 화면의 줄은 설정 홈의 같은 묶음과 같은 줄이다.
//   #/settings → 묶음 5개 · #/plan/settings, #/settings/briefing, #/settings/roster → 그 묶음의 줄 목록
import { useAppData } from '../../app/AppDataContext.tsx';
import { todayStr, useRoster } from '../../app/RosterContext.tsx';
import { navigate } from '../../app/router.ts';
import { PageHeader } from '../../components/PageHeader.tsx';
import { UNIT_STAGES } from '../../engine/curriculum.ts';
import { noticeOf } from '../../engine/notice.ts';
import { withHoursDefaults } from '../../engine/simulator/model.ts';
import { hhmm12 } from '../../engine/timeFmt.ts';
import { builtInHolidays } from '../../data/holidays/index.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import { callNameList } from '../briefing/personalModel.ts';
import { curriculumOf } from '../curriculum/curriculumModel.ts';
import { useMe } from '../dev/useMe.ts';
import { defaultMakeupHours } from '../makeup/makeupModel.ts';
import { Group, ScreenHeader, SettingsRow } from './SettingsParts.tsx';
import {
  SETTINGS_GROUPS,
  anchorsSummary,
  closuresSummary,
  defaultHolidayYear,
  holidaysSummary,
  hoursSummary,
  noticeSummary,
  type SettingsGroupDef,
} from './settingsModel.ts';

/** 줄 id → 줄 아래 요약(지금 값) */
export function useRowSummaries(): Record<string, string> {
  const { data } = useAppData();
  const { roster } = useRoster();
  const me = useMe();
  const auth = useAuth();
  const today = todayStr();
  const years = [...new Set(builtInHolidays.map((h) => h.date.slice(0, 4)))];
  const makeup = defaultMakeupHours(data.settings);
  const cur = curriculumOf(data);
  const custom = callNameList(roster).filter((x) => x.custom).length;
  return {
    holidays: holidaysSummary(builtInHolidays, data.customHolidays, defaultHolidayYear(years, today)),
    closures: closuresSummary(data.closures, today),
    makeupHours: `${hhmm12(makeup.start)} ~ ${hhmm12(makeup.end)}`,
    anchors: anchorsSummary(data.trackAnchors),
    notice: noticeSummary(noticeOf(data.settings)),
    texts: `전체 ${roster.briefingTexts.length} · 개인 ${roster.personalBriefingTexts.length}`,
    curriculum: `${UNIT_STAGES.map((s) => cur[s].prefix).join('·')} 단계 코드`,
    callNames: `바꾼 이름 ${custom}명`,
    hours: hoursSummary(data.settings.operatingWeekdays, withHoursDefaults(data.settings.operatingHours), hhmm12),
    sim: '시안에서 반을 옮겨 봐요',
    import: '학생 · 진도',
    me: `${me.name || (me.role === 'developer' ? '개발자' : '원장님')} · ${me.role === 'developer' ? '개발자' : '선생님'}`,
    academyInfo: data.settings.academyName,
    account: auth ? '로그인 · 로그아웃' : '이 기기에만 저장 중',
    backup: '파일로 저장 · 되돌리기',
  };
}

function GroupRows({ group, summaries }: { group: SettingsGroupDef; summaries: Record<string, string> }) {
  return (
    <>
      {group.rows.map((r) => (
        <SettingsRow key={r.id} title={r.title} summary={summaries[r.id]} onClick={() => navigate(r.path)} />
      ))}
    </>
  );
}

export function SettingsHome() {
  const summaries = useRowSummaries();
  return (
    <div>
      <PageHeader title="설정" />
      <div className="mt-2 space-y-[18px]">
        {SETTINGS_GROUPS.map((g) => (
          <Group key={g.id} title={g.title}>
            <GroupRows group={g} summaries={summaries} />
          </Group>
        ))}
      </div>
    </div>
  );
}

/** 탭 ⚙에서 여는 묶음 화면. 설정 홈에서 들어오면 ‹ 뒤로는 설정 홈, ⚙에서 왔으면 그 탭 */
export function GroupScreen({ group }: { group: SettingsGroupDef }) {
  const summaries = useRowSummaries();
  return (
    <div>
      <ScreenHeader title={group.gearTitle} group={{ path: group.gearPath ?? '', tabPath: group.tabPath }} />
      <Group>
        <GroupRows group={group} summaries={summaries} />
      </Group>
    </div>
  );
}
