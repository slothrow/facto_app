// 설정 화면의 ‹ 뒤로가 "들어온 곳"으로 돌아가게 하는 기억(PROMPTS_25 원칙 3).
// 들어온 곳 = 가장 최근에 본 줄 목록 화면(설정 홈 또는 탭 ⚙ 묶음 화면). 탭 첫 화면으로 나가면 잊는다.
// 새로고침했거나 주소로 바로 열었으면 모르는 것이므로 화면마다 정한 기본 주소로 간다.
import { GROUP_SCREEN_PATHS } from './settingsModel.ts';

const clean = (hashPath: string) => hashPath.replace(/\/+$/, '') || '/';

/** 새 주소로 갔을 때의 "들어온 곳". 줄 목록 화면이면 그 화면, 탭 첫 화면(한 칸짜리 주소)이면 없음, 그 밖(안쪽 화면)은 그대로 */
export function nextOrigin(origin: string | null, newPath: string): string | null {
  const p = clean(newPath);
  if (GROUP_SCREEN_PATHS.includes(p)) return p;
  if (p.split('/').filter(Boolean).length <= 1) return null;
  return origin;
}

/** ‹ 뒤로 목적지: 들어온 곳이 있으면 거기, 없으면 기본 주소 */
export function backFrom(origin: string | null, fallback: string): string {
  return origin ?? fallback;
}

/**
 * 탭 ⚙ 묶음 화면을 어디서 열었는지: 설정 홈에서 왔으면 '/settings', 탭에서(⚙) 왔으면 null.
 * 그 묶음 안 화면에 갔다가 돌아온 경우는 처음 들어온 곳을 그대로 둔다.
 */
export function nextParent(parent: string | null, oldPath: string, newPath: string): string | null {
  const o = clean(oldPath);
  const n = clean(newPath);
  if (!GROUP_SCREEN_PATHS.includes(n) || n === '/settings') return parent;
  if (o === '/settings') return '/settings';
  if (o.split('/').filter(Boolean).length <= 1) return null;
  return parent;
}

let origin: string | null = null;
const parents: Record<string, string | null> = {};
const pathNow = () => window.location.hash.replace(/^#/, '');
if (typeof window !== 'undefined') {
  origin = nextOrigin(null, pathNow());
  window.addEventListener('hashchange', (e) => {
    const next = pathNow();
    const old = e.oldURL.split('#')[1] ?? '';
    const n = clean(next);
    if (GROUP_SCREEN_PATHS.includes(n)) parents[n] = nextParent(parents[n] ?? null, old, next);
    origin = nextOrigin(origin, next);
  });
}

/** 탭 ⚙ 묶음 화면의 ‹ 뒤로: 설정 홈에서 왔으면 설정 홈, 아니면 그 탭 */
export const groupBack = (path: string, tabPath: string): string => parents[path] ?? tabPath;

export const currentOrigin = () => origin;
export const backTarget = (fallback: string): string => backFrom(origin, fallback);
