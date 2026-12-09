// 아주 작은 해시 라우터. 주소 예: #/plan/2027-01, #/settings
// 페이지 3개뿐이라 라우터 라이브러리 없이 처리한다.
import { useEffect, useState } from 'react';
import { pickDraft } from './simPick.ts';

const parse = () =>
  window.location.hash
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean);

export function useHashRoute(): string[] {
  const [segments, setSegments] = useState(parse);
  useEffect(() => {
    const onChange = () => setSegments(parse());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return segments;
}

export function navigate(path: string) {
  window.location.hash = path.startsWith('/') ? path : `/${path}`;
}

/**
 * 예전 주소 → 새 주소(PROMPTS_18). 할 일·출석·토요보강 화면은 없어졌고, 빈자리는 2차에서 정리한다.
 * 바꿀 필요가 없으면 null.
 */
export function redirectFor(segments: string[]): string | null {
  const [tab, a] = segments;
  if (tab === 'settings' && segments.length === 2) {
    // 설정 메뉴 개편(PROMPTS_25): 예전에 두 줄이 같이 쓰던 주소를 줄마다 하나씩으로
    if (a === 'dev') return '/settings/me';
    if (a === 'academy') return '/settings/academy-info';
  }
  if (tab === 'home' || tab === 'attend' || tab === 'makeup') return '/plan';
  if (tab === 'roster' && a === 'vacancy') return '/roster';
  // 반편성 개편(PROMPTS_26): 예전 시안 목록·고치기·적용·비교 주소는 모두 반편성 한 화면으로. 시안 주소면 그 시안을 연다
  if (tab === 'roster' && a === 'sim-compare') return '/roster/sim';
  if (tab === 'roster' && a === 'sim' && segments.length > 2) {
    pickDraft(segments[2]);
    return '/roster/sim';
  }
  return null;
}
