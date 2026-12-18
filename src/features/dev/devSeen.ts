// 앱개선 "마지막 본 시각"을 이 기기에만 기억한다(읽음 표시용).
import { useEffect, useState } from 'react';
import type { RosterData } from '../../storage/rosterTypes.ts';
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
  const [seen, setSeen] = useState(readSeen);
  useEffect(() => {
    const on = () => setSeen(readSeen());
    window.addEventListener(EVENT, on);
    // 앱개선 화면이 먼저 열려 알림이 이미 지나갔을 수 있으니(주소로 바로 열 때) 한 번 다시 읽는다
    on();
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return devBadgeCount(roster, role, seen);
}

const OPEN_ONLY_KEY = 'facto-app:dev-open-only';

/** [안 고친 것만] 켬/끔을 이 기기에 기억 */
export const readOpenOnly = (): boolean => {
  try {
    return window.localStorage.getItem(OPEN_ONLY_KEY) === '1';
  } catch {
    return false;
  }
};
export const writeOpenOnly = (on: boolean) => {
  try {
    window.localStorage.setItem(OPEN_ONLY_KEY, on ? '1' : '0');
  } catch {
    /* 기억 못 해도 이번 화면에서는 바뀐다 */
  }
};
