// 학사운영 앱과 하린 시간표는 같은 앱 코드를 쓰지만 홈 화면에는 따로 추가된다.
// 주소가 /harin이면 manifest·아이콘·제목·테마 색을 하린 것으로, 아니면 학사운영 것으로 바꾼다.
// 브라우저가 manifest를 읽기 전에 맞아야 해서 index.html <head>의 인라인 스크립트(같은 내용)가 처음에 한 번 하고,
// 앱 안에서 하린 화면 ↔ 다른 탭으로 옮길 때는 이 함수가 다시 맞춘다. (두 곳의 값은 같게 유지)
export interface AppIdentity {
  manifest: string;
  appleIcon: string;
  icon: string;
  appTitle: string;
  title: string;
  themeColor: string;
}

export const APP_IDENTITY: AppIdentity = {
  manifest: '/manifest.webmanifest',
  appleIcon: '/apple-touch-icon-180x180.png',
  icon: '/icon.svg',
  appTitle: '학사운영',
  title: '망포꿈수학 학사운영',
  themeColor: '#1F3A8A',
};

export const HARIN_IDENTITY: AppIdentity = {
  manifest: '/harin.webmanifest',
  appleIcon: '/icons/harin-v2-apple-touch-180.png',
  icon: '/icons/harin-v2-icon.svg',
  appTitle: '하린',
  title: '하린 시간표',
  themeColor: '#C2185B',
};

export const identityFor = (isHarin: boolean): AppIdentity => (isHarin ? HARIN_IDENTITY : APP_IDENTITY);

/** 주소 경로가 하린 시간표인가(/harin, /harin/…) */
export const isHarinPath = (pathname: string) => pathname === '/harin' || pathname.startsWith('/harin/');

function setLink(rel: string, href: string, extra?: (el: HTMLLinkElement) => void) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]${rel === 'icon' ? '[type="image/svg+xml"]' : ''}`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
  extra?.(el);
}

function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

/** manifest·아이콘·제목·테마 색을 맞춘다 */
export function applyAppIdentity(isHarin: boolean) {
  const id = identityFor(isHarin);
  // manifest 링크는 하나만 남긴다(처음 것이 쓰인다)
  const all = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]')];
  const keep = all[0];
  all.slice(1).forEach((l) => l.remove());
  if (keep) keep.href = id.manifest;
  else setLink('manifest', id.manifest);
  setLink('apple-touch-icon', id.appleIcon);
  setLink('icon', id.icon, (el) => (el.type = 'image/svg+xml'));
  setMeta('apple-mobile-web-app-title', id.appTitle);
  setMeta('theme-color', id.themeColor);
  document.title = id.title;
}
