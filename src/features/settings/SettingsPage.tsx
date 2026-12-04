// 설정 탭. SPEC 8.3.
import { format } from 'date-fns';
import { useRef, useState, type ReactNode } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import {
  addCustomHoliday,
  deleteClosure,
  deleteCustomHoliday,
  setHolidayIgnored,
  setTrackAnchor,
  updateSettings,
  upsertClosure,
} from '../../app/mutations.ts';
import { ClosureForm } from '../../components/ClosureForm.tsx';
import { ChevronLeft, ChevronRight } from '../../components/icons.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { BottomSheet, Button, Card, ConfirmDialog, Field, Toggle, WeekdayPicker, inputClass } from '../../components/ui.tsx';
import { DateField } from '../../components/DateField.tsx';
import { MonthStepper } from '../../components/MonthStepper.tsx';
import { MeSection } from '../dev/MeSection.tsx';
import { useMe } from '../dev/useMe.ts';
import { navigate } from '../../app/router.ts';
import { builtInHolidays } from '../../data/holidays/index.ts';
import { createSeedAppData } from '../../data/seedAppData.ts';
import { weekdayOf } from '../../engine/dates.ts';
import { shortDateDay } from '../../engine/timeFmt.ts';
import { WEEKDAY_NAMES } from '../../engine/label.ts';
import type { WeekNo, Weekday } from '../../engine/types.ts';
import { parseBackup, parseFullBackup, toFullBackupJson, type FullBackup } from '../../storage/backup.ts';
import { useRoster } from '../../app/RosterContext.tsx';
import { STORAGE_KEY } from '../../storage/localStorageRepository.ts';
import type { AppData, ClosureRow, TrackAnchorRow } from '../../storage/types.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import { CallNamesSection } from '../briefing/CallNamesSection.tsx';
import { NoticeEditor } from '../export/NoticeEditor.tsx';
import { cleanItems, noticeEqual, noticeOf, serializeNotice } from '../../engine/notice.ts';
import { CurriculumSettingsSection } from '../curriculum/CurriculumSettingsSection.tsx';
import { HoursSection } from './HoursSection.tsx';

/** 예전 백업에 없으면 지금 데이터를 남기는 항목 */
const KEEP_IF_MISSING = ['briefingTexts', 'personalBriefingTexts', 'tasks', 'taskStates', 'taskTemplates', 'todos', 'kidTimetables', 'kidCategories', 'kidActivities', 'kidBlocks', 'kidHomeworks', 'kidHomeworkChecks', 'devRequests', 'devRequestComments', 'kidBlockItems', 'kidWeekendItems'] as const;

const withDay = (date: string) => shortDateDay(date, format(new Date(), 'yyyy-MM-dd'));

// ---------------------------------------------------------------
// 설정 탭(PROMPTS_19, 시안 v2 5장): 묶음 순서 = 탭 순서. 줄을 누르면 들어가서 고친다(‹ 뒤로). 각 탭의 ⚙는 같은 묶음 화면을 연다.
//   #/settings                → 묶음 목록
//   #/settings/briefing       → 교육과정 · 부르는 이름   (브리핑 ⚙)
//   #/settings/roster         → 하린 시간표 · 운영 요일·수업 시간 · 반 편성·진도 가져오기   (시간표 ⚙)
//   #/settings/dev            → 내 이름·역할
//   #/settings/academy        → 공부방 정보 · 계정 · 백업
//   #/plan/settings           → 공휴일·휴원·행사 · 요일반 시작점·안내 달력 문구   (체험/보강 ⚙)
// ---------------------------------------------------------------

const BackHeader = ({ title }: { title: string }) => (
  <header className="mb-2 flex min-h-11 items-center gap-1">
    <button type="button" onClick={() => navigate('/settings')} aria-label="설정으로 돌아가기" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
      <ChevronLeft className="h-[22px] w-[22px]" />
    </button>
    <h1 className="text-[24px] font-extrabold tracking-[-0.4px]">{title}</h1>
  </header>
);

export function SettingsPage({ params = [] }: { params?: string[] }) {
  const [group] = params;
  if (group === 'briefing')
    return (
      <div>
        <BackHeader title="브리핑 설정" />
        <div className="space-y-4">
          <CurriculumSettingsSection />
          <CallNamesSection />
        </div>
      </div>
    );
  if (group === 'roster') return <RosterSettings />;
  if (group === 'dev')
    return (
      <div>
        <BackHeader title="앱개선 설정" />
        <MeSection />
      </div>
    );
  if (group === 'academy')
    return (
      <div>
        <BackHeader title="공부방 · 계정" />
        <div className="space-y-4">
          <AcademySection />
          <AccountSection />
          <DataSection />
        </div>
      </div>
    );
  return <SettingsHome />;
}

function RosterSettings() {
  return (
    <div>
      <BackHeader title="시간표 설정" />
      <div className="space-y-4">
        <ListGroup>
          <SettingsRow title="하린 시간표" summary="가족용 화면" onClick={() => navigate('/harin')} />
          <SettingsRow title="반 편성 시뮬레이터" summary="시안에서 반을 옮기고 합쳐 봐요" onClick={() => navigate('/roster/sim')} />
          <SettingsRow title="진도 가져오기" summary="엑셀 표를 붙여넣어요" onClick={() => navigate('/roster/progress-import')} />
          <SettingsRow title="학생 가져오기" summary="엑셀 표를 붙여넣어요" onClick={() => navigate('/roster/students/import')} />
        </ListGroup>
        <OperatingDaysSection />
        <HoursSection />
      </div>
    </div>
  );
}

function ListGroup({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line2 overflow-hidden rounded-box border border-line bg-surface">{children}</div>;
}

function SettingsRow({ title, summary, onClick }: { title: string; summary?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[58px] w-full items-center gap-3 px-4 py-2 text-left hover:bg-hover">
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] font-extrabold">{title}</b>
        {summary && <span className="block truncate text-[13px] text-ink2">{summary}</span>}
      </span>
      <ChevronRight className="h-[18px] w-[18px] shrink-0 text-ink3" />
    </button>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2 className="mb-2 px-1 text-[13px] font-extrabold text-ink2">{title}</h2>
    <ListGroup>{children}</ListGroup>
  </section>
);

function SettingsHome() {
  const { data } = useAppData();
  const { roster } = useRoster();
  const me = useMe();
  const closed = data.closures.filter((c) => c.kind === 'closed').length;
  const events = data.closures.filter((c) => c.kind === 'event').length;
  const holidays = builtInHolidays.filter((h) => h.date.startsWith(format(new Date(), 'yyyy'))).length + data.customHolidays.filter((h) => h.type === 'add').length;
  const hours = data.settings.operatingWeekdays.map((w) => WEEKDAY_NAMES[w]).join('');
  return (
    <div>
      <PageHeader title="설정" />
      <div className="space-y-4">
        <Group title="체험/보강">
          <SettingsRow title="공휴일·휴원·행사" summary={`공휴일 ${holidays} · 휴원 ${closed} · 행사 ${events}`} onClick={() => navigate('/plan/settings')} />
          <SettingsRow title="요일반 시작점 · 안내 달력 문구" onClick={() => navigate('/plan/settings')} />
        </Group>
        <Group title="브리핑">
          <SettingsRow title="문구 관리" summary={`전체 ${roster.briefingTexts.length} · 개인 ${roster.personalBriefingTexts.length}`} onClick={() => navigate('/briefing/texts')} />
          <SettingsRow title="교육과정 · 부르는 이름" onClick={() => navigate('/settings/briefing')} />
        </Group>
        <Group title="시간표">
          <SettingsRow title="하린 시간표" summary="가족용" onClick={() => navigate('/harin')} />
          <SettingsRow title="운영 요일 · 수업 시간" summary={`${hours}`} onClick={() => navigate('/settings/roster')} />
          <SettingsRow title="반 편성 시뮬레이터 · 진도 가져오기" onClick={() => navigate('/settings/roster')} />
        </Group>
        <Group title="앱개선">
          <SettingsRow title="내 이름 · 역할" summary={`${me.name || (me.role === 'developer' ? '개발자' : '원장님')} · ${me.role === 'developer' ? '개발자' : '선생님'}`} onClick={() => navigate('/settings/dev')} />
        </Group>
        <Group title="공부방 · 계정">
          <SettingsRow title="공부방 정보 · 계정 · 백업" onClick={() => navigate('/settings/academy')} />
        </Group>
      </div>
    </div>
  );
}

function AcademySection() {
  const { data, commit } = useAppData();
  const [name, setName] = useState(data.settings.academyName);
  const [slogan, setSlogan] = useState(data.settings.slogan);
  const dirty = name !== data.settings.academyName || slogan !== data.settings.slogan;
  return (
    <Card title="공부방 정보">
      <div className="space-y-3">
        <Field label="공부방 이름">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="하단 슬로건">
          <input className={inputClass} value={slogan} onChange={(e) => setSlogan(e.target.value)} />
        </Field>
        <Button
          variant="primary"
          className="w-full"
          disabled={!dirty}
          onClick={() => commit(updateSettings(data, { academyName: name.trim(), slogan: slogan.trim() }))}
        >
          저장
        </Button>
      </div>
    </Card>
  );
}

function OperatingDaysSection() {
  const { data, commit } = useAppData();
  return (
    <Card title="운영 요일">
      <WeekdayPicker
        value={data.settings.operatingWeekdays}
        options={[1, 2, 3, 4, 5]}
        onChange={(v) => commit(updateSettings(data, { operatingWeekdays: v as Weekday[] }))}
      />
      <p className="mt-2 text-sm text-ink3">끈 요일은 수업 날짜를 만들지 않습니다.</p>
    </Card>
  );
}

export function AnchorsSection() {
  const { data } = useAppData();
  return (
    <Card title="요일반 시작점">
      <p className="mb-3 text-sm text-ink3">
        요일마다 첫 수업 날짜와 그날의 진도(○월 진도 ○주)입니다. 여기서부터 수업을 이어서 계산합니다.
      </p>
      <div className="space-y-3">
        {data.trackAnchors.map((a) => (
          <AnchorRow key={a.weekday} anchor={a} />
        ))}
      </div>
    </Card>
  );
}

function AnchorRow({ anchor }: { anchor: TrackAnchorRow }) {
  const { data, commit } = useAppData();
  const [date, setDate] = useState(anchor.startDate);
  const [courseMonth, setCourseMonth] = useState(anchor.courseMonth);
  const [weekNo, setWeekNo] = useState<WeekNo>(anchor.weekNo);
  const [error, setError] = useState<string | null>(null);
  const dirty = date !== anchor.startDate || courseMonth !== anchor.courseMonth || weekNo !== anchor.weekNo;
  const name = WEEKDAY_NAMES[anchor.weekday];

  const save = () => {
    if (!date || !courseMonth) return setError('날짜와 진도 월을 골라 주세요.');
    if (weekdayOf(date) !== anchor.weekday) return setError(`${name}요일 날짜를 골라 주세요.`);
    setError(null);
    commit(setTrackAnchor(data, { weekday: anchor.weekday, startDate: date, courseMonth, weekNo }));
  };

  return (
    <div className="rounded-xl border border-line p-3">
      <p className="mb-2 font-bold">{name}요일</p>
      <div className="space-y-2">
        <DateField label={`${name}요일 시작 날짜`} value={date} onChange={setDate} />
        <MonthStepper label={`${name}요일 진도 월`} value={courseMonth} onChange={setCourseMonth} />
        <div className="flex gap-2" role="group" aria-label={`${name}요일 주`}>
          {([1, 2, 3, 4] as WeekNo[]).map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={weekNo === w}
              onClick={() => setWeekNo(w)}
              className={`h-11 flex-1 rounded-ctl border text-[15px] font-bold ${weekNo === w ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink'}`}
            >
              {w}주
            </button>
          ))}
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {dirty && (
        <Button variant="primary" className="mt-2 w-full" onClick={save}>
          {name}요일 시작점 저장
        </Button>
      )}
    </div>
  );
}

export function HolidaysSection() {
  const { data, commit } = useAppData();
  const years = [...new Set(builtInHolidays.map((h) => h.date.slice(0, 4)))];
  const thisYear = format(new Date(), 'yyyy');
  const todayYmd = format(new Date(), 'yyyy-MM-dd');
  const [year, setYear] = useState(years.includes(thisYear) ? thisYear : years[0]);
  const [newDate, setNewDate] = useState('');
  const [newName, setNewName] = useState('');

  const ignored = new Set(data.customHolidays.filter((h) => h.type === 'ignore').map((h) => h.date));
  const added = data.customHolidays.filter((h) => h.type === 'add');

  const add = async () => {
    if (!newDate || !newName.trim()) return;
    if (await commit(addCustomHoliday(data, newDate, newName.trim()), '공휴일을 추가했어요')) {
      setNewDate('');
      setNewName('');
    }
  };

  return (
    <Card title="공휴일">
      <div className="mb-3 flex gap-2">
        {years.map((y) => (
          <Button key={y} variant={y === year ? 'primary' : 'secondary'} onClick={() => setYear(y)}>
            {y}년
          </Button>
        ))}
      </div>
      <p className="mb-2 text-[13px] text-ink2">스위치를 켜면 그 공휴일에 정규수업을 해요.</p>
      <ul className="mb-4 divide-y divide-line2">
        {builtInHolidays
          .filter((h) => h.date.startsWith(year))
          .map((h) => (
            <li key={h.date} className="flex min-h-11 items-center justify-between gap-2 py-1">
              <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                <span className="shrink-0 text-ink">{shortDateDay(h.date, todayYmd)}</span>
                <span className={`truncate ${ignored.has(h.date) ? 'text-ink3 line-through' : 'text-danger'}`}>{h.name}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-ink2">
                수업함
                <Toggle on={ignored.has(h.date)} label={`${h.name} 수업함`} onChange={(v) => commit(setHolidayIgnored(data, h.date, h.name, v))} />
              </span>
            </li>
          ))}
      </ul>

      <p className="mb-2 font-bold">임시공휴일 추가</p>
      {added.length > 0 && (
        <ul className="mb-3 divide-y divide-line2">
          {added.map((h) => (
            <li key={h.date} className="flex min-h-11 items-center justify-between gap-2">
              <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                <span className="shrink-0 text-ink">{shortDateDay(h.date, todayYmd)}</span>
                <span className="truncate text-danger">{h.name}</span>
              </span>
              <Button variant="ghost" className="text-danger" onClick={() => commit(deleteCustomHoliday(data, h.date), '지웠어요')}>
                삭제
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        <DateField label="임시공휴일 날짜" value={newDate} onChange={setNewDate} />
        <input className={inputClass} placeholder="이름" value={newName} onChange={(e) => setNewName(e.target.value)} />
      </div>
      <Button className="mt-2 w-full" disabled={!newDate || !newName.trim()} onClick={add}>
        추가
      </Button>
    </Card>
  );
}

export function ClosuresSection({ kind }: { kind: ClosureRow['kind'] }) {
  const { data, commit } = useAppData();
  const [editing, setEditing] = useState<Partial<ClosureRow> | null>(null);
  const [deleting, setDeleting] = useState<ClosureRow | null>(null);
  const sorted = data.closures.filter((c) => c.kind === kind).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const weekdayText = (c: ClosureRow) =>
    c.weekdays && c.weekdays.length ? ` · ${c.weekdays.map((w) => WEEKDAY_NAMES[w]).join('·')}만` : '';

  return (
    <Card title={kind === 'closed' ? '휴원' : '행사'}>
      {sorted.length === 0 && <p className="mb-3 text-[15px] text-ink2">{kind === 'closed' ? '휴원이 없어요.' : '행사가 없어요.'}</p>}
      <ul className="mb-3 space-y-2">
        {sorted.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
            <span className="min-w-0">
              <span
                className={`mr-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium ${
                  c.kind === 'closed' ? 'bg-seg text-ink2' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {c.kind === 'closed' ? '휴원' : '행사'}
              </span>
              <span className="font-medium">{c.label}</span>
              <span className="block text-sm text-ink3">
                {withDay(c.startDate)}
                {c.endDate !== c.startDate && ` ~ ${withDay(c.endDate)}`}
                {weekdayText(c)}
              </span>
            </span>
            <span className="flex shrink-0 gap-1">
              <Button variant="ghost" onClick={() => setEditing(c)}>
                수정
              </Button>
              <Button variant="ghost" className="text-danger" onClick={() => setDeleting(c)}>
                삭제
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <Button className="w-full" onClick={() => setEditing({ kind })}>
        {kind === 'closed' ? '휴원 추가' : '행사 추가'}
      </Button>

      {editing && (
        <BottomSheet title={editing.id ? '고치기' : kind === 'closed' ? '휴원 추가' : '행사 추가'} onClose={() => setEditing(null)}>
          <ClosureForm
            kindFixed={kind}
            initial={editing}
            submitLabel="저장"
            onCancel={() => setEditing(null)}
            onSubmit={async (row) => {
              if (await commit(upsertClosure(data, row))) setEditing(null);
            }}
          />
        </BottomSheet>
      )}
      {deleting && (
        <ConfirmDialog
          title="삭제할까요?"
          body={`"${deleting.label}"을(를) 지웁니다. 휴원일이면 이후 수업 날짜가 다시 계산됩니다.`}
          confirmLabel="삭제"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await commit(deleteClosure(data, deleting.id), '지웠어요');
            setDeleting(null);
          }}
        />
      )}
    </Card>
  );
}

export function NoticeSection() {
  const { data, commit } = useAppData();
  const saved = noticeOf(data.settings);
  const [notice, setNotice] = useState(saved);
  return (
    <Card title="기본 안내 문구 (안내 달력 하단)">
      <p className="mb-3 text-sm text-ink3">안내 달력 아래 상자에 들어가는 보강·결제 안내예요. 항목을 하나씩 나눠 적어요.</p>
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
  );
}

function DataSection() {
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
    // 홈의 "백업 내보내기" 할 일이 이번 달엔 사라지게 마지막 백업 시각을 남긴다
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
    <Card title="데이터">
      <div className="space-y-2">
        <Button className="w-full" onClick={exportJson}>
          백업 파일 내보내기 (JSON)
        </Button>
        <Button className="w-full" onClick={() => fileRef.current?.click()}>
          백업 파일로 복원하기
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <Button variant="danger" className="w-full" onClick={() => setSeedOpen(true)}>
          초기 데이터 불러오기
        </Button>
        {auth && localBackup && (
          <Button className="w-full" onClick={() => setPendingRestore({ app: localBackup, roster: null, rosterMissing: [] })}>
            이 기기의 예전 데이터 가져오기
          </Button>
        )}
        <p className="text-sm text-ink3">
          {auth
            ? '온라인(Supabase)에 저장되어 로그인한 모든 기기에서 같은 데이터가 보입니다. 백업 파일에는 학생·반 데이터도 들어 있어요. 무료 플랜은 서버 백업이 약하니 한 달에 한 번은 꼭 내보내 두세요.'
            : '지금은 이 기기(브라우저)에만 저장됩니다. 바꾸기 전에 백업 파일을 내보내 두면 안전합니다.'}
        </p>
      </div>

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
    </Card>
  );
}

function readLocalBackup(): AppData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseBackup(raw) : null;
  } catch {
    return null;
  }
}

function AccountSection() {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  if (!auth) return null;
  return (
    <Card title="계정">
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
    </Card>
  );
}
