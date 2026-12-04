// 앱개선 "마지막 본 시각"을 이 기기에만 기억한다(읽음 표시용).
import { useEffect, useState } from 'react';
import type { RosterData } from '../../storage/rosterTypes.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import { devBadgeCount, type DevRole } from './devModel.ts';

const KEY = 'facto-app:dev-seen';
const EVENT = 'facto-app:dev-seen-changed';

export const readSeen = (): string | null => {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const markSeen = (now = new Date()) => {
  try {
    window.localStorage.setItem(KEY, now.toISOString());
  } catch {
    /* 기억 못 해도 화면은 그대로 */
  }
  window.dispatchEvent(new Event(EVENT));
};

/** 탭 빨간 숫자. 앱개선 화면을 열면 읽음으로 바뀐다 */
export function useDevBadge(roster: RosterData, role: DevRole): number {
  const userId = useAuth()?.userId ?? null;
  const [seen, setSeen] = useState(readSeen);
  useEffect(() => {
    const on = () => setSeen(readSeen());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return devBadgeCount(roster, role, seen, userId);
}
