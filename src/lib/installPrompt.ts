// 안드로이드 크롬의 "홈 화면에 추가" 요청(beforeinstallprompt)을 받아 둔다. 앱이 뜨기 전에 올 수 있어 main.tsx에서 불러 일찍 등록한다.
import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

/** [바로 추가]를 눌러 설치 창을 띄울 수 있나 + 띄우기 */
export function useInstallPrompt(): { canPrompt: boolean; prompt: () => Promise<boolean> } {
  const can = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => deferred !== null,
  );
  return {
    canPrompt: can,
    prompt: async () => {
      if (!deferred) return false;
      await deferred.prompt();
      const choice = await deferred.userChoice;
      deferred = null;
      listeners.forEach((l) => l());
      return choice.outcome === 'accepted';
    },
  };
}
