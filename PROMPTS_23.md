# PROMPTS_23: 하린 아이콘 글자를 "하린"으로 (빠르게)

> 확인 없이 끝까지. DB 변경 없음. 보고서: `docs/reports/2026-12-04-harin-icon-23.md`

22에서 아이콘이 "하" 한 글자로 만들어졌다(PROMPTS_22를 읽은 뒤 지시가 "하린" 두 글자로 바뀜). 아이콘만 다시 만든다.

1. `public/icons/harin-icon.svg`·`harin-192.png`·`harin-512.png`·`harin-maskable-512.png`·`harin-apple-touch-180.png`: 분홍(#C2185B) 네모 + 흰 원 + 분홍 굵은 **"하린" 두 글자**, 가로 한 줄.
   - 두 글자가 흰 원 안에 여유 있게 들어가게 글자 크기 조정(원 지름의 약 70% 폭). 원이 좁으면 원을 조금 키워도 됨.
   - maskable은 가운데 80% 안전 영역 안에 "하린"이 완전히 들어가야 함(원형으로 잘려도 안 잘림).
   - 글꼴은 SVG를 PNG로 굽는 환경에 확실히 있는 굵은 한글 글꼴로(굽고 나서 네모 깨짐 없는지 눈으로 확인).
2. 서비스 워커 캐시 때문에 옛 아이콘이 남지 않게 파일 이름을 바꾸거나(`harin-v2-*`) manifest 아이콘 주소에 `?v=2`. `harin.webmanifest`·`index.html` 인라인 스크립트·`appIdentity.ts`·`harin.html`의 아이콘 주소 모두 같이 바꿈.
3. 확인: 빌드, `icons-side-by-side.png`(꿈·하린) 다시 캡처 + 48px로 줄인 하린 아이콘도 한 장(작아도 읽히는지), maskable을 원형으로 잘라 본 캡처 한 장. `docs/screens/2026-12-04-harin-icon-23/`. 커밋·푸시·배포 확인.
