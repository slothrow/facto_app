// ⚙️ 설정(docs/harin/DESIGN.md "설정 화면", 시안 v4 ①). 탭 없이 화면 안에서 앞으로/뒤로.
// 첫 화면: 지금 보는 시간표(이름·메모, 보이는 시간, 대표, 복제) + 목록(학원·숙제·종류) + 이 시간표 지우기.
// 폰: 전체 화면. PC(≥1024): 오른쪽 편집 칸 자리(폭 440).
import { useState } from 'react';
import { useRoster } from '../../../app/RosterContext.tsx';
import { BottomSheet, ConfirmDialog } from '../../../components/ui.tsx';
import { useInstallPrompt } from '../../../lib/installPrompt.ts';
import { shortTime, toMinutes, fromMinutes } from '../../../engine/classTime.ts';
import { VIEW_END, VIEW_START } from '../../../engine/harin/index.ts';
import { HARIN_COLORS as C, academyPalette, useHarinScale } from '../harinTheme.ts';
import { deleteTimetableChange, duplicateTimetable, setMainChange } from '../harinModel.ts';
import { ActivityEdit, ActivityList } from './ActivityScreens.tsx';
import { CategoryEdit, CategoryList } from './CategoryScreens.tsx';
import { HomeworkEdit, HomeworkList } from './HomeworkScreens.tsx';
import { Card, DangerZone, Field, Group, NavBar, Row, Stepper, Switch, TextInput, Tile } from './SettingsUI.tsx';
import type { Nav, Screen } from './types.ts';

export type { Screen } from './types.ts';

export function SettingsSheet({ initial, currentId, onOpenTimetable, onClose }: { initial: Screen; currentId: string | null; onOpenTimetable: (id: string) => void; onClose: () => void }) {
  const pc = useHarinScale().size === 'pc';
  const [stack, setStack] = useState<Screen[]>([initial]);
  const screen = stack[stack.length - 1];
  const nav: Nav = {
    timetableId: currentId,
    go: (s) => setStack((st) => [...st, s]),
    back: () => (stack.length <= 1 ? onClose() : setStack((st) => st.slice(0, -1))),
    close: onClose,
  };

  const body = (
    <>
      {screen.k === 'home' && <Home currentId={currentId} nav={nav} onOpenTimetable={onOpenTimetable} onClose={onClose} />}
      {screen.k === 'meta' && <Meta currentId={currentId} nav={nav} />}
      {screen.k === 'clone' && <Clone currentId={currentId} nav={nav} onOpenTimetable={onOpenTimetable} />}
      {screen.k === 'acts' && <ActivityList nav={nav} />}
      {screen.k === 'act' && <ActivityEdit id={screen.id} nav={nav} />}
      {screen.k === 'hws' && <HomeworkList nav={nav} />}
      {screen.k === 'hw' && <HomeworkEdit id={screen.id} nav={nav} />}
      {screen.k === 'cats' && <CategoryList nav={nav} />}
      {screen.k === 'cat' && <CategoryEdit id={screen.id} nav={nav} />}
    </>
  );

  return pc ? (
    <div className="fixed inset-0 z-40 bg-[rgba(30,25,20,.25)]" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="설정" onClick={(e) => e.stopPropagation()} className="absolute top-0 right-0 h-full w-[440px] overflow-y-auto border-l px-4 py-4 font-sans shadow-xl" style={{ background: C.bg, borderColor: C.line, color: C.ink }}>
        {body}
      </aside>
    </div>
  ) : (
    <div role="dialog" aria-modal="true" aria-label="설정" className="fixed inset-0 z-40 overflow-y-auto px-3.5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))] font-sans" style={{ background: C.bg, color: C.ink }}>
      <div className="mx-auto max-w-[480px]">{body}</div>
    </div>
  );
}

// ---------------------------------------------------------------
// 첫 화면
// ---------------------------------------------------------------

function Home({ currentId, nav, onOpenTimetable, onClose }: { currentId: string | null; nav: Nav; onOpenTimetable: (id: string) => void; onClose: () => void }) {
  const { roster, mutate } = useRoster();
  const list = [...roster.kidTimetables].sort((a, b) => a.sort - b.sort);
  const t = list.find((x) => x.id === currentId);
  const [confirmDel, setConfirmDel] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const blocksOfT = t ? roster.kidBlocks.filter((b) => b.timetableId === t.id).length : 0;
  void onOpenTimetable;

  const acts = [...roster.kidActivities].sort((a, b) => a.sort - b.sort);
  const hws = [...roster.kidHomeworks].sort((a, b) => a.sort - b.sort);
  const cats = [...roster.kidCategories].sort((a, b) => a.sort - b.sort);
  const names = (xs: { name: string }[]) => xs.slice(0, 5).map((x) => x.name).join(' · ') + (xs.length > 5 ? ' …' : '');

  const start = toMinutes(t?.viewStart ?? VIEW_START);
  const end = toMinutes(t?.viewEnd ?? VIEW_END);
  const setRange = (s: number, e: number) => {
    if (!t || s < 0 || e > 23 * 60 + 50 || s >= e) return;
    void mutate({ upsert: { kidTimetables: [{ ...t, viewStart: fromMinutes(s), viewEnd: fromMinutes(e) }] } }, '');
  };

  return (
    <>
      <NavBar title="설정" onBack={onClose} />
      {t ? (
        <>
          <Group>지금 보는 시간표</Group>
          <Card>
            <Row title={t.name} badge={t.isMain ? '대표' : undefined} sub={t.memo || '메모 없음'} onClick={() => nav.go({ k: 'meta' })} />
            <Row title="보이는 시간" sub="방학 시간표는 오전부터로 바꿔 두세요" chevron={false} />
            <div className="flex items-center justify-between gap-2 px-3.5 pb-3">
              <span className="text-[12.5px] font-bold whitespace-nowrap" style={{ color: C.ink3 }}>
                시작
              </span>
              <Stepper label="시작 시각" value={shortTime(fromMinutes(start))} onMinus={() => setRange(start - 10, end)} onPlus={() => setRange(start + 10, end)} minusDisabled={start <= 0} plusDisabled={start + 10 >= end} />
              <span className="text-[12.5px] font-bold whitespace-nowrap" style={{ color: C.ink3 }}>
                끝
              </span>
              <Stepper label="끝 시각" value={shortTime(fromMinutes(end))} onMinus={() => setRange(start, end - 10)} onPlus={() => setRange(start, end + 10)} minusDisabled={end - 10 <= start} plusDisabled={end >= 23 * 60 + 50} />
            </div>
            <Row title="대표 시간표" sub="앱을 열면 이 시간표가 먼저 보여요">
              <Switch label="대표 시간표" on={t.isMain} disabled={t.isMain} onChange={() => void mutate(setMainChange(list, t.id), `"${t.name}"을 대표로 정했어요`)} />
            </Row>
            <Row title="복제해서 새 시간표 만들기" sub="예: 겨울방학 시간표를 이걸로 시작" onClick={() => nav.go({ k: 'clone' })} />
          </Card>
        </>
      ) : (
        <p className="mt-4 text-[14px]" style={{ color: C.ink2 }}>
          시간표를 먼저 만들어 주세요.
        </p>
      )}

      <Group>목록 — 한 번 등록해 두고 시간표에서 골라 써요</Group>
      <Card>
        <Row lead={<Tile bg={acts[0] ? academyPalette(acts[0].color, 0).bg : '#D7E8F8'}>{acts[0]?.emoji ?? '🎹'}</Tile>} title="학원·장소" sub={names(acts) || '아직 없어요'} value={acts.length} onClick={() => nav.go({ k: 'acts' })} />
        <Row lead={<Tile bg="#FFF0C4">✏️</Tile>} title="숙제" sub={names(hws) || '아직 없어요'} value={hws.length} onClick={() => nav.go({ k: 'hws' })} />
        <Row lead={<Tile bg="#F1EEE8">🗂️</Tile>} title="종류" sub={names(cats)} value={cats.length} onClick={() => nav.go({ k: 'cats' })} />
      </Card>

      {t && <DangerZone label="이 시간표 지우기" onClick={() => setConfirmDel(true)} />}

      <Group>홈 화면</Group>
      <Card>
        <Row title="홈 화면에 하린 아이콘 만들기" sub="학사운영 앱과 따로 아이콘이 생겨요" onClick={() => setInstallOpen(true)} />
      </Card>
      {installOpen && <InstallSheet onClose={() => setInstallOpen(false)} />}
      {confirmDel && t && (
        <ConfirmDialog
          title={`"${t.name}"을 지울까요?`}
          body={`일정 ${blocksOfT}개도 함께 지워지고 되돌릴 수 없어요.${t.isMain && list.length > 1 ? ' 남은 시간표 중 맨 위가 대표가 돼요.' : ''}`}
          confirmLabel="지우기"
          danger
          onConfirm={() => {
            void mutate(deleteTimetableChange(roster, t.id), '지웠어요');
            setConfirmDel(false);
            onClose();
          }}
          onCancel={() => setConfirmDel(false)}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------
// 이름·메모, 복제
// ---------------------------------------------------------------

function Meta({ currentId, nav }: { currentId: string | null; nav: Nav }) {
  const { roster, mutate } = useRoster();
  const t = roster.kidTimetables.find((x) => x.id === currentId);
  const [name, setName] = useState(t?.name ?? '');
  const [memo, setMemo] = useState(t?.memo ?? '');
  if (!t) return null;
  return (
    <>
      <NavBar
        title="이름·메모"
        onBack={nav.back}
        saveDisabled={!name.trim()}
        onSave={() => {
          void mutate({ upsert: { kidTimetables: [{ ...t, name: name.trim(), memo: memo.trim() || null }] } }, '저장했어요');
          nav.back();
        }}
      />
      <Card>
        <Field label="시간표 이름">
          <TextInput label="시간표 이름" value={name} onChange={setName} maxLength={40} placeholder="예: 26.12월 시간표" autoFocus />
        </Field>
        <Field label="메모 (적용 기간 등, 선택)">
          <TextInput label="메모" value={memo} onChange={setMemo} maxLength={200} placeholder="예: 12/1~12/23 학기" />
        </Field>
      </Card>
    </>
  );
}

function Clone({ currentId, nav, onOpenTimetable }: { currentId: string | null; nav: Nav; onOpenTimetable: (id: string) => void }) {
  const { roster, mutate } = useRoster();
  const t = roster.kidTimetables.find((x) => x.id === currentId);
  const [name, setName] = useState('');
  if (!t) return null;
  return (
    <>
      <NavBar
        title="복제해서 새 시간표"
        onBack={nav.back}
        saveDisabled={!name.trim()}
        onSave={async () => {
          const c = duplicateTimetable(roster, t.id, name);
          const created = c.upsert?.kidTimetables?.[0];
          if (created && (await mutate(c, `"${name.trim()}"을 만들었어요`))) onOpenTimetable(created.id);
        }}
      />
      <Card>
        <Field label={`"${t.name}"을 복사해서 만들 시간표 이름`} hint="일정까지 복사돼요">
          <TextInput label="새 시간표 이름" value={name} onChange={setName} maxLength={40} placeholder="예: 겨울방학 시간표" autoFocus />
        </Field>
      </Card>
    </>
  );
}

/** 홈 화면에 하린 아이콘 만들기 안내(안드로이드·아이폰). 크롬이 설치 요청을 줬으면 [바로 추가]도 보인다 */
function InstallSheet({ onClose }: { onClose: () => void }) {
  const { canPrompt, prompt } = useInstallPrompt();
  const atHarin = window.location.pathname.startsWith('/harin');
  return (
    <BottomSheet title="홈 화면에 하린 아이콘 만들기" onClose={onClose}>
      <div className="space-y-3 text-[15px]" style={{ color: C.ink }}>
        {!atHarin && <p style={{ color: C.ink2 }}>하린 아이콘은 주소 끝에 /harin이 붙은 화면에서 추가해야 해요. 주소창에 직접 /harin으로 들어와 주세요.</p>}
        <p>
          <b>안드로이드</b> 크롬: ⋮ 메뉴 → <b>홈 화면에 추가</b>
        </p>
        <p>
          <b>아이폰</b> 사파리: 공유 → <b>홈 화면에 추가</b>
        </p>
        {canPrompt && (
          <button type="button" onClick={() => void prompt().then((ok) => ok && onClose())} className="h-12 w-full rounded-2xl text-[15px] font-bold text-white" style={{ background: C.accent }}>
            바로 추가
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
