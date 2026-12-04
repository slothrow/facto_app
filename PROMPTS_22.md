# PROMPTS_22: 하린 시간표를 따로 홈 화면에 추가 (빠르게)

> 확인 없이 끝까지. 보고서: `docs/reports/2026-12-04-harin-pwa-22.md`, 스크린샷: `docs/screens/2026-12-04-harin-pwa-22/`. DB 변경 없음.

## 목표
`/harin` 화면에서 "홈 화면에 추가"를 하면 학사운영 앱과 **별도의 아이콘**이 생기고, 누르면 **바로 하린 시간표**가 열린다. 학사운영 앱 아이콘은 지금 그대로("꿈").

## 할 일
1. **하린 전용 manifest** `public/harin.webmanifest`
   - `id: "/harin"`, `start_url: "/harin"`, `scope: "/harin"`, `display: "standalone"`
   - `name: "하린 시간표"`, `short_name: "하린"`
   - `theme_color`·`background_color`: 하린 화면 바탕과 맞춤(분홍 #C2185B 계열 테마)
   - 아이콘 192·512·maskable: **분홍(#C2185B) 네모 + 흰 원 + 분홍 굵은 "하"** (학사운영 "꿈" 아이콘과 같은 구성, 색만 분홍. 주황 점은 빼서 구분). `public/icons/harin-*.png`로 만들고 apple-touch-icon 180도.
2. **경로에 따라 manifest·아이콘·제목 바꾸기**
   - `/harin`으로 들어오면 `<link rel="manifest">`를 `harin.webmanifest`로, `apple-touch-icon`을 하린 아이콘으로, `apple-mobile-web-app-title`을 "하린", `theme-color`를 하린 색으로.
   - **브라우저가 manifest를 읽기 전에** 바뀌어야 하므로 `index.html` `<head>` 안 인라인 스크립트에서 `location.pathname`을 보고 처리(React 마운트 후 바꾸는 방식만 쓰지 말 것). vite-plugin-pwa가 manifest 링크를 자동으로 넣는다면 그 링크를 이 스크립트가 덮어쓰도록 순서를 맞추거나, 링크를 직접 관리하도록 설정.
   - 앱 안에서 `/harin` ↔ 다른 탭으로 이동할 때도 같은 함수로 다시 맞춤.
3. **서비스 워커**: `/harin`에서 오프라인·새로고침 시에도 하린 화면이 열리게(navigateFallback 그대로 쓰면 됨, 확인만). `harin.webmanifest`와 하린 아이콘도 precache.
4. **로그인**: 하린 아이콘으로 열었을 때 로그인 세션이 학사운영 앱과 같이 유지되는지 확인(같은 도메인이라 유지될 것). 로그인 화면이 나오면 로그인 후 `/harin`으로 돌아오게.
5. **안내**: 하린 ⚙ 설정 맨 아래에 한 줄 "홈 화면에 하린 아이콘 만들기 ›" → 누르면 시트: 안드로이드(크롬 ⋮ → 홈 화면에 추가), 아이폰(사파리 공유 → 홈 화면에 추가) 두 줄 설명. 안드로이드 크롬에서 `beforeinstallprompt`가 오면 시트에 [바로 추가] 버튼도.

## 확인
- `npm test`, 타입, 빌드.
- 빌드 결과를 preview로 띄워 `/harin`에서 `document.querySelector('link[rel=manifest]').href`가 harin.webmanifest인지, `/`에서는 기존 manifest인지 확인하고 보고서에 적기. Chrome DevTools Application > Manifest 화면(또는 같은 정보)을 `/harin`·`/` 각각 캡처.
- 아이콘 두 개(꿈·하) 나란히 놓은 이미지 캡처.
- 커밋·푸시·배포 확인. 보고서에 **폰에서 해 볼 순서**(기존 하린 바로가기가 있으면 지우고 다시 추가) 적기.
