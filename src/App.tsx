import { AppDataProvider, useAppData } from './app/AppDataContext.tsx';
import { navigate, redirectFor, useHashRoute } from './app/router.ts';
import { useEffect } from 'react';
import { applyAppIdentity } from './lib/appIdentity.ts';
import { useRoster } from './app/RosterContext.tsx';
import { useDevBadge } from './features/dev/devSeen.ts';
import { useBriefingBadge } from './features/briefing/useBriefingBadge.ts';
import { useMe } from './features/dev/useMe.ts';
import { TABS } from './app/tabs.tsx';
import { helpFor } from './app/help.ts';
import { HelpFooter } from './components/HelpFooter.tsx';
import { AuthGate } from './features/auth/AuthGate.tsx';
import { RosterProvider } from './app/RosterContext.tsx';
import { LocalStorageRepository } from './storage/localStorageRepository.ts';
import { LocalRosterRepository, SupabaseRosterRepository } from './storage/rosterRepository.ts';
import { supabase } from './storage/supabaseClient.ts';
import { SupabaseRepository } from './storage/supabaseRepository.ts';

// Supabase 접속 정보(.env.local)가 있으면 로그인 후 Supabase에 저장,
// 없으면 개발용으로 이 기기(localStorage)에만 저장한다.
const localRepo = new LocalStorageRepository(window.localStorage);
const remoteRepo = supabase ? new SupabaseRepository(supabase) : null;
const localRoster = new LocalRosterRepository(window.localStorage);
const remoteRoster = supabase ? new SupabaseRosterRepository(supabase) : null;

export default function App() {
  if (!supabase || !remoteRepo || !remoteRoster) {
    return (
      <AppDataProvider repo={localRepo}>
        <RosterProvider repo={localRoster}>
          <Shell />
        </RosterProvider>
      </AppDataProvider>
    );
  }
  return (
    <AuthGate db={supabase}>
      {(session) => (
        // 계정이 바뀌면 데이터를 처음부터 다시 불러온다
        <AppDataProvider key={session.user.id} repo={remoteRepo}>
          <RosterProvider repo={remoteRoster}>
            <Shell />
          </RosterProvider>
        </AppDataProvider>
      )}
    </AuthGate>
  );
}

function Shell() {
  const segments = useHashRoute();
  const [tabId, ...params] = segments;
  const { toast, revision } = useAppData();
  const { roster } = useRoster();
  const me = useMe();
  const tab = TABS.find((t) => t.id === tabId) ?? TABS[0];
  // 하린 시간표 화면 ↔ 다른 탭: 홈 화면에 추가할 때 쓰이는 manifest·아이콘·제목을 화면에 맞춘다(처음 한 번은 index.html <head> 스크립트가 한다)
  const isHarinTab = tab.id === 'harin';
  useEffect(() => applyAppIdentity(isHarinTab), [isHarinTab]);
  const help = helpFor(tab.id, tab.id === tabId ? params : []);
  const badges: Record<string, number> = { dev: useDevBadge(roster, me.role), briefing: useBriefingBadge() };

  // 예전 주소(할 일·출석·토요보강 등)는 새 화면으로 옮긴다
  const moved = redirectFor(segments);
  useEffect(() => {
    if (moved) window.location.replace(`#${moved}`);
  }, [moved]);
  if (moved) return null;

  // 하린이 시간표: 공부방 앱과 다른 화면(하단 탭 없음)
  if (tab.fullScreen) {
    return (
      <>
        <div key={`${tab.id}-${revision}`}>{tab.render(params)}</div>
        {toast && <Toast text={toast} bottom="bottom-[calc(1.5rem+env(safe-area-inset-bottom))]" />}
      </>
    );
  }

  return (
    <div className="min-h-dvh bg-bg">
      {/* 폰·PC 모두 가운데 640px 한 줄. 좌우는 바탕색 */}
      <main className="mx-auto w-full max-w-[640px] px-3.5 pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        <div key={`${tab.id}-${revision}`}>{tab.render(params)}</div>
        {help && <HelpFooter key={`help-${tab.id}-${params[0] ?? ''}`} help={help} />}
      </main>

      {toast && <Toast text={toast} bottom="bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" />}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-[640px]">
          {TABS.filter((t) => !t.hiddenUnder).map((t) => {
            const active = t.id === (tab.hiddenUnder ?? tab.id);
            const Icon = t.icon;
            const n = badges[t.id] ?? 0;
            return (
              <li key={t.id} className="relative flex-1">
                <button
                  type="button"
                  onClick={() => navigate(`/${t.id}`)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-16 w-full flex-col items-center justify-center gap-[3px] text-[11.5px] hover:bg-hover ${active ? 'font-extrabold text-pri' : 'font-semibold text-ink3'}`}
                >
                  <Icon className="h-[22px] w-[22px]" />
                  {t.label}
                </button>
                {n > 0 && (
                  <span className={`pointer-events-none absolute top-[7px] left-1/2 ml-[7px] flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white ${t.id === 'dev' && me.role === 'teacher' ? 'bg-[#15803D]' : 'bg-danger'}`} aria-label={`${n}개`}>
                    {n}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function Toast({ text, bottom }: { text: string; bottom: string }) {
  return (
    <div className={`pointer-events-none fixed inset-x-0 ${bottom} z-50 flex justify-center px-4`}>
      <div role="status" className="rounded-ctl bg-ink/90 px-4 py-2 font-sans text-[15px] text-white shadow-lg">
        {text}
      </div>
    </div>
  );
}
