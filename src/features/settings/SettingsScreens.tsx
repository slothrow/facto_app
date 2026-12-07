// 설정의 단독 화면들(PROMPTS_25 S4·S6~S8): 한 줄 = 한 화면. 제목은 줄 이름과 같다.
//   #/settings/makeup-hours · notice · curriculum · call-names · hours · import · academy-info · account · backup · me
import { format } from 'date-fns';
import { useRef, useState, type ReactNode } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { useRoster } from '../../app/RosterContext.tsx';
import { updateSettings } from '../../app/mutations.ts';
import { navigate } from '../../app/router.ts';
import { Button, Card, ConfirmDialog, Field, WeekdayPicker, inputClass } from '../../components/ui.tsx';
import { createSeedAppData } from '../../data/seedAppData.ts';
import { cleanItems, noticeEqual, noticeOf, serializeNotice } from '../../engine/notice.ts';
import type { Weekday } from '../../engine/types.ts';
import { parseBackup, parseFullBackup, toFullBackupJson, type FullBackup } from '../../storage/backup.ts';
import { STORAGE_KEY } from '../../storage/localStorageRepository.ts';
import type { AppData } from '../../storage/types.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import { CallNamesSection } from '../briefing/CallNamesSection.tsx';
import { CurriculumSettingsSection } from '../curriculum/CurriculumSettingsSection.tsx';
import { MeSection } from '../dev/MeSection.tsx';
import { NoticeEditor } from '../export/NoticeEditor.tsx';
import { MakeupHoursSection } from '../makeup/MakeupHoursSection.tsx';
import { HoursSection } from './HoursSection.tsx';
import { Group, Lead, ListGroup, ScreenHeader, SettingsRow } from './SettingsParts.tsx';
import { rowTitle } from './settingsModel.ts';

const Screen = ({ id, children, title }: { id?: string; title?: string; children: ReactNode }) => (
  <div>
    <ScreenHeader title={title ?? rowTitle(id ?? '')} />
    <div className="space-y-4">{children}</div>
  </div>
);

export const MakeupHoursPage = () => (
  <Screen id="makeupHours">
    <MakeupHoursSection />
  </Screen>
);
export const CurriculumPage = () => (
  <Screen id="curriculum">
    <CurriculumSettingsSection />
  </Screen>
);
export const CallNamesPage = () => (
  <Screen id="callNames">
    <CallNamesSection />
  </Screen>
);
export const MePage = () => (
  <Screen id="me">
    <MeSection />
  </Screen>
);

/** 안내 달력 문구 */
export function NoticePage() {
  const { data, commit } = useAppData();
  const saved = noticeOf(data.settings);
  const [notice, setNotice] = useState(saved);
  return (
    <Screen id="notice">
      <Card>
        <p className="mb-3 text-[14px] text-ink2">안내 달력 아래 상자에 들어가는 보강·결제 안내예요. 항목을 하나씩 나눠 적어요.</p>
        <NoticeEditor value={notice} onChange={setNotice} />
        <Button
          variant="primary"
          className="mt-3 w-full"
          disabled={noticeEqual(notice, saved) && Boolean(data.settings.notice)}
          onClick={() => {
            const clean = cleanItems(notice);
            // 새 목록을 저장하고, 예전 칸(noticeTemplate)도 같은 내용의 글로 맞춰 둔다
            void commit(updateSettings(data, { notice: clean, noticeTemplate: serializeNotice(clean) }), '안내 문구를 저장했어요');
            setNotice(clean);
          }}
        >
          저장
        </Button>
      </Card>
    </Screen>
  );
}

/** 운영 요일 + 운영 시간(+ 학년별 선호 시간대) */
export function HoursPage() {
  const { data, commit } = useAppData();
  return (
    <Screen id="hours">
      <Card title="운영 요일">
        <WeekdayPicker
          value={data.settings.operatingWeekdays}
          options={[1, 2, 3, 4, 5]}
          onChange={(v) => commit(updateSettings(data, { operatingWeekdays: v as Weekday[] }))}
        />
        <p className="mt-2 text-sm text-ink2">끈 요일은 수업 날짜를 만들지 않습니다.</p>
      </Card>
      <HoursSection />
    </Screen>
  );
}

/** 엑셀로 가져오기: 학생 · 진도 두 줄 */
export function ImportPage() {
  return (
    <Screen id="import">
      <Lead>엑셀 표를 복사해 붙여넣어요.</Lead>
      <ListGroup>
        <SettingsRow title="학생 가져오기" summary="이름·학년·반을 한 번에" onClick={() => navigate('/roster/students/import')} />
        <SettingsRow title="진도 가져오기" summary="반별 진도 기준점을 한 번에" onClick={() => navigate('/roster/progress-import')} />
      </ListGroup>
    </Screen>
  );
}

export function AcademyInfoPage() {
  const { data, commit } = useAppData();
  const [name, setName] = useState(data.settings.academyName);
  const [slogan, setSlogan] = useState(data.settings.slogan);
  const dirty = name !== data.settings.academyName || slogan !== data.settings.slogan;
  return (
    <Screen id="academyInfo">
      <Card>
        <div className="space-y-3">
          <Field label="공부방 이름">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="하단 슬로건">
            <input className={inputClass} value={slogan} onChange={(e) => setSlogan(e.target.value)} />
          </Field>
          <Button variant="primary" className="w-full" disabled={!dirty} onClick={() => commit(updateSettings(data, { academyName: name.trim(), slogan: slogan.trim() }))}>
            저장
          </Button>
        </div>
      </Card>
    </Screen>
  );
}

export function AccountPage() {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Screen id="account">
      <Card>
        {auth ? (
          <>
            <p className="mb-3 text-base text-ink2">{auth.email} 로 로그인됨</p>
            <Button
              className="w-full"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await auth.signOut();
              }}
            >
              로그아웃
            </Button>
          </>
        ) : (
          <p className="text-base text-ink2">지금은 로그인 없이 이 기기에만 저장하는 상태예요.</p>
        )}
      </Card>
    </Screen>
  );
}

/** 예전 백업에 없으면 지금 데이터를 남기는 항목 */
const KEEP_IF_MISSING = ['briefingTexts', 'personalBriefingTexts', 'tasks', 'taskStates', 'taskTemplates', 'todos', 'kidTimetables', 'kidCategories', 'kidActivities', 'kidBlocks', 'kidHomeworks', 'kidHomeworkChecks', 'devRequests', 'devRequestComments', 'kidBlockItems', 'kidWeekendItems'] as const;

function readLocalBackup(): AppData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseBackup(raw) : null;
  } catch {
    return null;
  }
}

/** 백업·복원: 파일로 저장 / 파일에서 되돌리기, 그 아래 "조심" 묶음에 처음 상태로 되돌리기 */
export function BackupPage() {
  const { data, replaceAll, showToast, commit } = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const { roster, replaceRoster } = useRoster();
  const [pendingRestore, setPendingRestore] = useState<FullBackup | null>(null);
  const [seedOpen, setSeedOpen] = useState(false);
  const auth = useAuth();
  // 3단계까지 이 기기(localStorage)에 저장했던 데이터. 온라인으로 옮길 때 쓴다.
  const [localBackup] = useState(readLocalBackup);

  const exportJson = () => {
    const blob = new Blob([toFullBackupJson(data, roster)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `facto-backup-${format(new Date(), 'yyyyMMdd-HHmm')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    // 마지막 백업 시각을 남긴다(월 1회 백업 안내용)
    void commit(updateSettings(data, { lastBackupAt: new Date().toISOString() }), '백업 파일을 저장했어요');
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPendingRestore(parseFullBackup(await file.text()));
    } catch (e) {
      showToast(`복원할 수 없어요: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Screen id="backup">
      <Lead>휴대폰을 바꾸거나 실수로 지웠을 때 쓰는 곳이에요. 평소에는 들어올 일이 없어요.</Lead>
      <Group>
        <SettingsRow title="파일로 저장" summary="지금 데이터를 파일 하나로 받아요" onClick={exportJson} />
        <SettingsRow title="파일에서 되돌리기" summary="저장한 파일로 되돌려요" onClick={() => fileRef.current?.click()} />
        {auth && localBackup && (
          <SettingsRow title="이 기기의 예전 데이터 가져오기" summary="예전에 이 기기에만 저장하던 데이터예요" onClick={() => setPendingRestore({ app: localBackup, roster: null, rosterMissing: [] })} />
        )}
      </Group>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <p className="text-[14px] leading-[1.5] text-ink2">
        {auth
          ? '온라인(Supabase)에 저장되어 로그인한 모든 기기에서 같은 데이터가 보입니다. 백업 파일에는 학생·반 데이터도 들어 있어요. 무료 플랜은 서버 백업이 약하니 한 달에 한 번은 꼭 저장해 두세요.'
          : '지금은 이 기기(브라우저)에만 저장됩니다. 바꾸기 전에 백업 파일을 저장해 두면 안전합니다.'}
      </p>
      <Group title="조심">
        <SettingsRow title={<span className="text-danger">처음 상태로 되돌리기</span>} summary="확인한 뒤 실행해요" onClick={() => setSeedOpen(true)} />
      </Group>

      {pendingRestore && (
        <ConfirmDialog
          title="백업으로 복원할까요?"
          body={
            pendingRestore.roster
              ? '수업 달력과 학생·반 데이터가 모두 백업 파일 내용으로 바뀝니다. 되돌릴 수 없습니다.'
              : '수업 달력 데이터가 백업 파일 내용으로 바뀝니다(이 파일에는 학생 데이터가 없어서 학생·반은 그대로). 되돌릴 수 없습니다.'
          }
          confirmLabel="복원"
          danger
          onCancel={() => setPendingRestore(null)}
          onConfirm={async () => {
            const p = pendingRestore;
            setPendingRestore(null);
            const ok = await replaceAll(p.app, '백업으로 복원했어요');
            if (ok && p.roster) {
              try {
                // 예전 백업에 없던 자료(반·학생과 무관한 브리핑 문구, 할 일)는 지금 것을 그대로 둔다
                const restored = { ...p.roster };
                for (const k of KEEP_IF_MISSING) if (p.rosterMissing.includes(k)) (restored as Record<string, unknown>)[k] = roster[k];
                await replaceRoster(restored);
              } catch (e) {
                showToast(`학생 데이터를 복원하지 못했어요: ${e instanceof Error ? e.message : String(e)}`);
              }
            }
          }}
        />
      )}
      {seedOpen && (
        <ConfirmDialog
          title="초기 데이터로 되돌릴까요?"
          body="수업 달력에서 바꾼 내용이 모두 지워지고 처음 상태(2026년 11·12월 확정)로 돌아갑니다. 학생·반 데이터는 그대로예요. 되돌릴 수 없습니다."
          confirmLabel="되돌리기"
          danger
          onCancel={() => setSeedOpen(false)}
          onConfirm={async () => {
            await replaceAll(createSeedAppData(), '초기 데이터로 되돌렸어요');
            setSeedOpen(false);
          }}
        />
      )}
    </Screen>
  );
}
