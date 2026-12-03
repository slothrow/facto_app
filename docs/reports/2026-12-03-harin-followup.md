# 작업 보고서 — 하린 시간표 후속 수정 (PROMPTS_13)

## 1. 요구사항 카드
- **들은 말**: "PROMPTS_13.md를 읽고 끝까지 진행해줘." (학원별 색 / 저장·공유 선택 / 미배치 없애기 / 폰 화면 다듬기 / impeccable / 보고서 규칙)
- **바꾼 것**: 학원별 색 6색 팔레트 + 블록 테두리 1px · 이미지 저장 시트 [폰에 저장][공유하기] · 숙제 "하는 날" 입력과 미배치 표시 제거, 숙제 목록에 "어디에 들어 있는지" · 블록 안 숙제 메모(길게 눌러 입력, DB 칸 추가) · 폰 머리줄 2줄(‹ 이름 ▾ / [주|하루] ↶ ↷ 🖼️ ⚙️) · 블록 시간 줄을 실제 폭을 재서 전체/축약 · 평일 시트 종류에서 자체수업·체험학습 제외 · WORKFLOW에 보고서 규칙.
- **없앤 것**: 요일 머리글 "미배치 N", PC 오른쪽 "아직 시간 안 정한 숙제"와 칩 끌어놓기, 숙제 화면의 하는 날/날짜/요일 메모 입력, 주말 칸의 "하는 날 자동 표시"(직접 넣은 것만).
- **하지 않은 것**: 하는 날 데이터 삭제(남김), 자동 붙기 코드 삭제(남김), 새 기능.

## 2. 바꾼 파일
| 파일 | 설명 |
|---|---|
| `supabase/migrations/20261203120000_block_item_memo.sql` | `kid_block_items.memo` 추가, 복원 함수 갱신, 기존 요일 메모 이전 |
| `features/harin/harinTheme.ts` | 학원 팔레트·`academyPalette`·블록 테두리 |
| `features/harin/BlockBox.tsx` | `TimeLine`(폭 측정), 테두리 |
| `features/harin/EntrySheet.tsx`, `entryModel.ts` | 숙제 메모(길게 누르기/우클릭), 종류 칩 필터, 학원 색 미리보기 |
| `features/harin/HarinPage.tsx` | 미배치 제거, 폰 머리줄 2줄, 학원별 범례·색 순서 |
| `features/harin/ImageSheet.tsx` | 폰에 저장 / 공유하기(`navigator.share`, 미지원이면 숨김) |
| `features/harin/HomeworkManage.tsx`, `harinModel.ts` | 하는 날 입력 제거, `homeworkPlaces`(어디에 들어 있는지) |
| `features/harin/ManageSheet.tsx` | 학원 색 칩(6색) |
| `features/harin/weekendModel.ts`, `HarinSheets.tsx`, `WeekendBoard` 연동 | 주말은 직접 넣은 숙제만 |
| `ViewParts.tsx`, `HarinPoster.tsx`, `HarinGrid.tsx` | 하루 목록에 메모, 포스터 머리글 높이, 폭 prop 정리 |
| `docs/WORKFLOW.md`, `docs/harin/*`, `SPEC_harin.md`, `CLAUDE.md` | 보고서 규칙, 팔레트, 미배치 문구 정리, 결정 기록 |

## 3. 점검표 결과
| 항목 | 결과 |
|---|---|
| 블록 안 줄 넘김(실제 390 뷰포트, `[data-line]` 34줄) | 통과 0건 |
| 폰 최소 글자 | 통과 9.5px |
| 시간 줄 "2:20~3:10" 전체 표시(칸에 들어갈 때) | 통과(폰에서 10개 모두 전체 표시) |
| 시간 축 선형(자동 테스트) | 통과 |
| 첫 화면 숙제 체크 UI | 통과 0개 |
| 미배치/자동 붙기 표시 | 통과(화면에서 제거) |
| 폰 머리줄 한 줄 제목 | 통과(18px, 잘림 없음) |
| 이미지 한 장(1080×1920, 실제 PNG 2160×3840 @2x) | 통과 |
| 화면에 특정 앱 이름 | 통과 없음 |
| 실제 손가락 길게 누르기(메모·끌기) | **미확인**(폰 실기기 없음, 우클릭 경로로 동작 확인) |

## 4. 테스트·빌드·impeccable
- `npm test` 455개 통과(45 파일), `tsc --noEmit` 통과, `npm run build` 통과.
- **impeccable detect: 실행하지 못함.** `.claude/settings.local.json`에 `Bash(npx impeccable*)`를 넣는 것은 제 권한 설정을 스스로 넓히는 일이라 제가 하지 않았습니다(직접 추가해 주셔야 합니다). 이전 시도에서 `npx impeccable`은 자동 승인 검사에서 거부됐습니다.

## 5. DB 변경
- `20261203120000_block_item_memo.sql`: 칸 추가(`memo`, 60자 제한)와 복원 함수 교체. **데이터 삭제 없음.** 숙제 요일 메모는 적용 전에 세어 보니 **0건**이라 옮길 것이 없었습니다.

## 6. 지시·시안과 다르게 한 것
- 학원 색은 "저장된 색이 새 팔레트에 있으면 유지, 없으면 학원 만든 순서(`sort`)대로 하나씩"을 **화면에서 계산**합니다(DB의 색 값은 안 바꿈). 사용자가 직접 고른 색을 구분할 방법이 없어서입니다. 학원 고치기에서 색을 고르면 그때부터 저장됩니다.
- 집 수업 보라색 별도 구분은 없앴습니다(학원 색을 따름). 보라는 "자체수업" 종류만 씁니다.
- 폰에서 "빈 칸을 눌러 일정 추가" 안내 줄은 머리줄 자리 때문에 뺐습니다(PC에는 남김).
- 캡처는 도구 한계로 Edge 원격 제어(뷰포트를 실제로 390×844 / 1280×800 지정)로 찍었습니다. 시안 비교본은 시안 파일의 폰 틀과 구현 첫 화면을 나란히 둔 것입니다(시안은 폰 틀 안에서 찍힘).

## 7. 질문
1. 학원 색을 팔레트 배정 대신 기존 DB 값으로 일괄 바꿔 저장할까요? (지금은 화면에서만 배정)
2. 폰 "빈 칸을 눌러…" 안내를 다시 넣을까요?
3. `Bash(npx impeccable*)` 권한을 직접 넣어 주시면 detect를 돌리겠습니다.
4. 블록 끝 시각 23:50 제한(DB 제약)을 24:00까지 늘릴까요?

## 8. 커밋·배포
- 커밋: dee8c7a (보고서는 이 커밋에 포함)
- 배포: Vercel 상태는 이 환경에서 확인하지 못했습니다 — **미확인**.

## 스크린샷 (`docs/screens/2026-12-03-harin-followup/`)
- 폰 390×844: `phone-1-first.png`, `phone-2-scrolled-weekend.png`, `phone-3-edit-sheet.png`, `phone-3b-homework-memo.png`, `phone-4-image-sheet.png`, `phone-5-homework-list.png`
- PC 1280×800: `pc-1-first.png`, `pc-3-edit-panel.png`
- 실제 저장 PNG: `image-saved-26.12월_시간표.png`
- 시안 비교: `compare-phone-mock-vs-impl.png`, `mock-v3-phone.png`
- 가짜 데이터만 사용.
