# 플레이팩토 공부방 학사운영 앱

## 프로젝트 개요
- 수학 공부방(플레이팩토 망포꿈수학) 원장이 쓰는 학사운영 웹앱.
- 사용자 2명: 원장(주 사용자, 안드로이드 폰), 개발자 겸 테스터(PC + 안드로이드).
- **1단계 목표**
  1. 요일별 수업 회차를 달력에 자동 배치하고, 수정하고, 확정하는 기능
  2. 학부모 배포용 "두 달치 수업 안내 달력" 이미지(PNG) 생성 기능
- 이후 탭 단위로 기능을 추가할 예정: 반 편성, 학생 등록, 상담 기록, 출결·보강 관리.
- 상세 기획서(**작업 전 반드시 읽을 것**):
  - `docs/SPEC.md` — 1단계: 회차 계획, 안내 달력 이미지
  - `docs/SPEC_students.md` — 2단계: 반·학생·대기자·체험수업·결석
  - `docs/SPEC_briefing.md` — 3단계: 교육과정 진도, 브리핑 문구, 수업 후 브리핑(카톡 공유)
  - `docs/SPEC_simulator.md` — 4단계: 반 편성 시뮬레이터(시안에서 반 옮기기·합치기·검토 → 적용)
  - `docs/SPEC_home.md` — 5단계: 탭 재구성(홈/브리핑/시간표/달력/설정), 빈자리 현황, 할 일 홈(보관됨), 8장 공용 할 일 달력(26단계)
  - `docs/SPEC_personal_briefing.md` — 6단계(27~29단계): 개인브리핑(아이 이름이 들어간 문구), 개인 문구, 부르는 이름
  - `docs/academy/PRODUCT.md`·`DESIGN.md`·`DECISIONS.md` — 학사운영 앱(공부방) 화면의 목적·디자인 토큰(시안 v9)·결정 기록(PROMPTS_18 이후). 학사운영 화면을 고치기 전에 읽는다
  - `docs/WORKFLOW.md`, `docs/harin/PRODUCT.md`·`DESIGN.md`·`DECISIONS.md`·`REWORK_CARD.md`, 시안 `docs/design/harin_redesign_v3.html` — 하린 시간표의 화면 구성·디자인(12단계 재설계). **SPEC_harin과 다르면 이쪽이 우선**
  - `docs/SPEC_harin.md` — 7단계(30~34단계): 하린이 시간표(딸의 평일 하교 후 시간표, `/harin`, `kid_*` 표). 공부방 데이터와 섞지 않는다. 14~17장(8단계, 35~41단계): [주간]/[하루] 보기, 숙제·오늘의 숙제, 아이콘. 23~28장(11단계): 폰 시간표=이미지, 학교 종류, 숙제 하는 날 직접 선택, 토·일 칸, 눌러서 바로 추가·편집

## 개발자에 대해
- 개발자는 Claude Code로 바이브 코딩을 한다. Supabase·Vercel은 설치만 했고 개념은 잘 모른다.
  → 클라우드 설정 단계는 쉬운 한국어로, 어디서 무엇을 클릭·입력하는지 하나씩 안내할 것.
- 단순한 구조를 선호한다. 라이브러리는 꼭 필요할 때만 추가하고, 추가할 때 이유를 한 줄로 설명할 것.
- 설명·질문·커밋 메시지는 한국어. 코드 식별자는 영어.

## 기술 스택
- React + TypeScript + Vite, PWA(vite-plugin-pwa)
- 스타일: Tailwind CSS
- 날짜: date-fns. 날짜는 `'YYYY-MM-DD'` 문자열로 다루고, 시간대(Asia/Seoul) 때문에 하루 밀리는 버그가 없게 할 것
- 테스트: Vitest
- 이미지 출력: html-to-image(또는 동급) — 화면의 달력 DOM을 PNG로 변환
- 백엔드: Supabase(Auth + Postgres), 배포: Vercel
- 4단계 전까지는 localStorage에 저장한다. 저장소는 인터페이스(Repository)로 분리해서 나중에 Supabase 구현으로 갈아끼울 수 있게 할 것.

## 용어 사전 (코드는 코드명, 화면은 "화면 표시" 글자를 쓸 것)
| 용어 | 코드명 | 화면 표시 | 뜻 |
|---|---|---|---|
| 요일반 | `track` | 요일반 | 같은 요일의 모든 반. 1단계에서는 요일 단위로 회차가 함께 움직인다 |
| 수업월 | `courseMonth` (`'YYYY-MM'`) | ○월 진도 (예: 12월 진도) | 4회 묶음. 교재 진도와 교육비의 단위. 달력상의 월과 다를 수 있다 |
| 주차 | `weekNo` (1~4) | 주 (1주, 1월 1주) | 수업월 안에서 몇 번째 수업인지 |
| 회차 | `session` | (가능하면 표시 안 함) 필요 시 "수업" | (날짜, 요일반, 수업월, 주차) 한 건 |
| 달력월 | `calendarMonth` | 달력월 | 실제 달력의 월 |
| 공휴일 | `holiday` | 공휴일 | 내장 데이터. 자동으로 휴강 |
| 휴원일 | `closure` | 휴원일 | 원장이 지정한 휴강(방학, 연수 등) |
| 행사일 | `event` | 행사일 | 표시만 하고 수업에는 영향 없음(예: 보드게임 페스티벌) |
| 비우기 | `skip` | 휴강 | 특정 날짜를 수업 없이 비워서 이후 회차를 뒤로 미는 것 |
| 고정 | `pin` | 고정 | 특정 날짜의 회차를 직접 지정하는 것 |
| 보강데이 | `makeupDay` | 보강데이 | 월 1회 토요일, 30분 단위로 보강하는 날 |
| 확정 | `confirmed` | 확정 | 학부모에게 배포한 달. 회차가 고정된다 |
| 앞섬/밀림 | `offset` | 앞섬/밀림 | 요일반 진도가 달력월보다 몇 회 앞서거나 밀렸는지 |
| 반 | `class` | 반 | 요일 + 시작 시간(50분 수업) + 학년. 같은 요일반(track)의 회차를 따른다. 삭제 없이 폐반 |
| 배정 | `enrollment` | 배정 | 학생이 어느 반에 언제부터 언제까지 있었는지(기간). 반 이동 = 이전 배정 종료 + 새 배정 |
| 대기자 | `waitlist` | 대기자 | 문의 후 아직 등록하지 않은 아이. 단계: 문의 → 체험 예약 → 체험 완료 → 등록/포기 |
| 체험수업 | `trial` | 체험수업 | 대기자(또는 이름만)가 특정 날짜·반에서 받는 체험. 기록만 한다 |
| 결석 | `absence` | 결석 | (날짜, 반, 학생). 기본은 전원 출석이고 결석만 저장한다 |
| 단계 | `stage` | 단계 | 교육과정 단계. 베이직 → K → P → A → B → S 순서 고정. 베이직은 단원 없이 날짜별 수업 계획을 쓴다 |
| 단원 | `unit` | 단원 | 단계 안의 1~12. 수업월 하나 = 단원 하나. 12 다음은 다음 단계 1 |
| 수업 코드 | `code` | 수업 코드 | 단계 코드 + 단원 + "-" + 주차. 예: `P1-1`. 달력월이 아니라 수업월 기준 |
| 진도 기준점 | `progressAnchor` | 진도 기준점 | 반마다 "이 수업월에 이 단계 몇 단원". 이후 수업월마다 단원이 1씩 오른다 |
| 베이직 수업 계획 | `basicLesson` | 베이직 수업 계획 | 베이직 반의 (반, 날짜)별 수업 제목·브리핑 문구. 선생님이 2주쯤 전에 미리 적는다 |
| 브리핑 문구 | `briefingText` | 전체 문구 | 수업 코드당 문구 1개(아이 이름 없음). 문구 저장소 |
| 브리핑 기록 | `briefing` | 브리핑 기록 | (날짜, 반, 학생, 종류)에게 실제로 보낸 문구 기록. 보낸 문구 그대로 남긴다 |
| 전체브리핑 | briefing kind `class` | 전체브리핑 | 같은 반 아이 모두에게 같은 문구. 예전 "브리핑"(kind 없는 예전 기록도 class) |
| 개인브리핑 | briefing kind `personal` | 개인브리핑 | 같은 반 문구에 아이 이름만 넣어 아이별로 보내는 문구. 확인 → 보내기 |
| 개인 문구 | `personalBriefingText` (`personal_briefing_texts`) | 개인 문구 | 코드별 개인브리핑 문구. `{이름}` 자리 포함 |
| 부르는 이름 | `callName` (`students.call_name`) | 부르는 이름 | `{이름}` 자리에 들어가는 이름(예: 하솜이). 비면 자동값(`engine/personalBriefing.ts`의 `defaultCallName`) |
| 시안 | `draft` | 시안 | 현재 시간표를 복사해 반을 옮기고·만들고·빼고·합쳐 보는 연습판. 실제 반·학생은 바뀌지 않는다. 시간표 탭의 [반편성](`#/roster/sim`)에서 실제 시간표와 같은 격자로 바로 고친다(PROMPTS_26) |
| 기준일 | `baseDate` | 기준일 | 시안을 만들 때 복사한 날짜. 그날 운영 중인 반과 배정된 학생을 복사한다 |
| 빼놓은 반 | `removed` | 빼놓은 반 | 시안 시간표에서 뺀 반(삭제 아님). 적용하면 폐반 |
| 합치기 | `merge` | 합치기 | 시안에서 A반 학생을 B반으로 옮기고 A반을 없애는 것. 합친 반은 B반 진도를 따른다 |
| 상태 태그 | `tag` | 상태 태그 | 시안 속 아이 표시: 유지(keep)·이동(move)·퇴원 예정(leaving)·신규(new)·미정(undecided) |
| 적용 | `apply` | (화면에서 뺌) | 시안을 실제 반·배정에 반영하는 것. DB 함수 하나에서 한 번에(트랜잭션) 실행. PROMPTS_26부터 화면 연결을 끊었다(코드·DB 함수는 보관). 실제 시간표 옮기기는 `features/roster/board/moveClass.ts`의 날짜부터 옮기기 |
| 수업 달력 | `plan` | 수업 달력 | 예전 "회차 계획" 화면. 달력 탭의 기본 화면 |
| 빈자리 | `vacancy` | 빈자리 | 기준일에 학년별로 기존 반 남은 자리 + 새 반 개설 가능 시각 + 맞는 대기자 수(상담용) |
| 기준일(빈자리) | `baseDate` | 기준일 | 빈자리를 계산하는 날짜. 그날의 반·배정·학년도로 계산(3월이면 학년이 오른다) |
| 희망 시작 시기 | `wishStartMonth` (`'YYYY-MM'`) | 희망 시작 시기 | 대기자가 다니기 시작하고 싶은 달. 비우면 언제든 |
| 자동 할 일 | `autoTask` | 자동 할 일 | 앱 데이터에서 규칙으로 계산되는 할 일(안내 달력 만들기, 출석 확인 등). 상태만 저장 |
| 반복 할 일 | `taskTemplate` | 반복 할 일 | 매월·매년·행사 기준 템플릿에서 날짜별로 생기는 할 일 |
| 할 일(달력) | `todo` | 할 일 | 공용 할 일 달력의 한 줄(날짜, 글, 완료, 별표). 26단계부터 하단 첫 탭 |
| 출석 확인 | `attendanceCheck` | 출석 확인 | (날짜, 반) 출석 체크를 마쳤다는 기록. 결석을 표시하면 자동으로 남는다 |
| 하린이 시간표 | `kidTimetable` (`kid_timetables`) | 시간표(하린 화면) | 하린이 평일 시간표 한 버전(예: 2학기, 겨울방학). 하나만 대표(`isMain`, ★) |
| 블록 | `kidBlock` (`kid_blocks`) | 블록 | 하린이 시간표의 한 칸(요일, 시작~끝, 종류, 학원). 10분 단위, 13:30~23:00 |
| 종류 | `kidCategory` (`kid_categories`) | 종류 | 블록 분류(학원·이동·식사·휴식·숙제·기타 + 추가). 색·이모지·기본 길이 |
| 학원 | `kidActivity` (`kid_activities`) | 학원 | 하린이가 다니는 수업(이모지·색·장소·이동 시간·집 수업 여부). 공부방의 '반'과 다르다 |
| 이동 블록 | `travelBlock` | 이동 | 학원 앞뒤에 자동으로 붙는 이동 시간. 저장하지 않고 계산(`engine/harin/travel.ts`). 블록별 override만 저장 |
| 집 수업 | `isHome` | 집에서 듣는 수업 | 화상영어처럼 이동이 없는 학원 |
| 숙제 | `kidHomework` (`kid_homeworks`) | 숙제 | 하린이가 한 번 등록해 두는 숙제(과목·이모지·예상 시간). 하는 날은 직접 고른다: 매주 반복 요일(월~일 여러 개) + 특정 날짜(여러 개) + 요일·날짜별 메모. 학원 연결은 표시용. (13단계) "하는 날" 입력은 화면에서 없앴고 숙제는 시간표 블록에 넣은 것만 보인다 |
| 날짜별 숙제 | `homeworksForDate` | 숙제(시간표 메뉴에서 고름) | 날짜별로 해당하는 숙제 목록. 11단계에서 "오늘의 숙제" 카드는 없앴다. 체크는 `kid_homework_checks`(날짜, 숙제)에 부모가 기록 |
| 주말 칸 | `kidWeekendItem` (`kid_weekend_items`) | 주말(토/일) | 하린 시간표 맨 아래 한 칸(토·일 합침). 항목(종류·이름·시간·메모) 또는 숙제를 골라 넣은 것(`homework_id`). 시간표 버전마다. 토·일 숙제도 자동 표시 |
| 개선 요청 | `devRequest` (`dev_requests`) | 앱개선 | 앱개선 탭 = 카톡 대화방(29단계). 원장님 글 = 요청 한 건, 개발자가 [완료]하면 "✓ 고침", 답글은 `dev_request_comments`. 개발자는 [안 고친 것 복사]로 Claude Code에 붙여넣는다 |
| 수업 길이 | `lessonMinutes` (`classes.lesson_minutes`) | 수업 길이(90분 등) | 반마다 30~120분(기본 50). 기간 한정(`minutesFrom`~`minutesTo` 수업월)이면 그 기간에만 그 길이, 밖은 50분. 코드는 `engine/classTime.ts`의 `classMinutes` |
| 보강 학생 | `classGuest` (`class_guests`) | 보강 | 결석 보강으로 그날 다른 반에 오는 아이. 그 반 출석 명단·브리핑 목록에 "보강"으로 들어간다 |
| 블록 할 일 | `kidBlockItem` (`kid_block_items`) | 여기서 할 일 | 하린 시간표 블록 안 할 일 목록(도서관 등). 숙제와 연결하면 체크가 같이 보인다 |

> 화면 표기: 27단계부터 기존 화면의 "브리핑"(문구·기록·현황)은 맥락에 맞게 **"전체브리핑"**으로 바꿀 대상이다(28단계에서 변경). 하단 탭 이름 "브리핑"은 두 화면을 묶는 이름이라 그대로 둔다.

## 보관 중인 모듈
### 할 일 알림(자동·반복·직접 할 일) — 26단계에 보관
- **목적**: 앱 데이터를 보고 할 일을 자동으로 만들어 홈에 띄우던 기능(안내 달력 만들기, 출석 확인, 대기자 후속 연락, 매월·매년 반복 업무 등, SPEC_home 3~4장). 26단계에 홈을 단순한 공용 할 일 달력(SPEC_home 8장)으로 바꾸면서 화면에서만 숨겼다.
- **코드**: `src/engine/tasks/`(자동 규칙·반복 템플릿·나누기, 테스트 `tasks.test.ts` 계속 실행), `src/features/home/`(예전 홈 화면·할 일 묶음, 화면에 연결 안 됨), `src/features/settings/TaskRulesSection.tsx`·`TemplatesSection.tsx`(설정 → 할 일 관리).
- **표**: `tasks`(직접 추가), `task_states`(완료·미루기·숨김), `task_templates`(반복 템플릿). 마이그레이션 `20261111000100_tasks.sql`, `20261111000200_task_templates.sql`. 지우지 말 것. 백업·복원에도 계속 들어간다.
- **계속 쓰는 것**: 출석 화면의 [확인 완료](`attendance_checks`, `features/home/taskModel.ts`의 `isAttendanceChecked`)와 빈자리.
- **다시 켜는 방법**: 설정값 `settings.features.reminders = true` → 설정에 할 일 관리가 다시 보인다(판단: `features/todos/todoModel.ts`의 `remindersOn`). 지금은 화면 스위치가 없어서 Supabase SQL Editor에서
  `update public.settings set data = jsonb_set(data, '{features}', '{"reminders": true}') where id = 1;` (끄려면 `false`).
  예전 홈 화면까지 되살리려면 `src/app/tabs.tsx`에서 `features/home/HomePage.tsx`를 다시 연결한다.
- **나중 방향**: ① 자동·반복 할 일을 할 일 달력에 **'추천 할 일'**로 흐리게 보여 주고, 사용자가 [추가]를 누르면 그 날짜의 `todos` 한 줄로 채택(채택·무시는 `task_states`에 기록). ② 텔레그램 알림을 붙일 때 이 엔진(`buildAutoTasks`, 반복 템플릿)을 알림 내용의 데이터 원천으로 쓴다.

## 핵심 규칙 요약 (상세: SPEC.md 3장)
1. 요일반마다 독립적으로, 수업 가능한 날짜를 순서대로 채워 회차를 이어 붙인다(롤링). 4주 다음은 다음 수업월 1주.
2. 공휴일·휴원일·비운 날짜는 건너뛴다(뒤로 밀림). 비우기를 취소하면 다시 당겨진다.
3. 고정·확정된 회차는 그대로 두고, 그 뒤부터 다시 이어서 계산한다.
4. 스케줄 엔진은 UI·DB와 분리된 순수 함수(`src/engine`)로 만들고, 모든 규칙은 테스트로 검증한다.

## 작업 원칙
- **모든 작업은 `docs/WORKFLOW.md`를 따른다. 화면별 `PRODUCT.md`/`DESIGN.md`/`DECISIONS.md`를 먼저 읽는다**(하린 시간표: `docs/harin/`). 화면 모양이 바뀌는 요청은 시안(`docs/design/`)을 먼저 보고 승인받는다.
- `PROMPTS.md`(1~5단계), `PROMPTS_2.md`(6~10단계), `PROMPTS_3.md`(11~15단계), `PROMPTS_4.md`(16~20단계), `PROMPTS_5.md`(21~25단계), `PROMPTS_6.md`(27~29단계), `PROMPTS_8.md`(35~41단계: 하린 보기·숙제, 개선 요청 메모), `PROMPTS_9.md`(42~47단계: 수업 길이·결석만 체크·보강·안내 달력 새 디자인·하린 블록 할 일)의 단계별로 진행한다(26단계는 대화로 받은 지시, 30~34단계는 대화로 받은 기획 → `docs/SPEC_harin.md`). 한 단계가 끝나면 ① 만든 것 요약 ② 내가 직접 확인하는 방법 ③ git 커밋.
- 엔진 로직을 고칠 때는 테스트부터. SPEC 7장의 기준 데이터 테스트는 절대 깨지면 안 된다.
- 모바일 우선 UI: 폭 360~430px 기준, 터치 영역 44px 이상, 글씨는 크게. PC에서도 깨지지 않게.
- 아이들 개인정보 보안(상세: SPEC_students.md 11장):
  - 이중 잠금: Supabase 새 사용자 가입은 꺼 두고, 모든 테이블 RLS를 "로그인 + `app_members` 등록자"(`private.is_member()`)로 제한한다. 새 테이블도 반드시 같은 정책.
  - 프론트엔드·Vercel 환경변수에는 URL과 publishable(anon) key만. service_role(secret) key는 절대 `VITE_` 변수나 코드에 넣지 않는다.
  - 학생 이름·연락처를 URL, 콘솔 로그, 에러 메시지에 넣지 않는다(URL에는 id만).
  - 실제 명단 파일(`data/initial_roster.csv`)은 git에 올리지 않고, 코드·시드 SQL에도 넣지 않는다.
  - 백업 내보내기에 학생 데이터를 포함하고, 월 1회 백업을 안내한다. 주민번호 등 불필요한 개인정보는 받지 않는다.
- 로컬 작업(npm 설치·실행, 테스트, 빌드, 코드 수정, git 커밋)은 묻지 말고 판단해서 진행하고 결과만 보고한다.
- 묻지 않고 진행(결과만 보고): 기존 데이터를 건드리지 않는 DB 변경(테이블·칸·인덱스·정책 추가, 함수 교체 등 마이그레이션), 테스트·빌드가 통과한 뒤의 git push·배포.
- 먼저 확인받기: 데이터 삭제, 테이블 삭제, 기존 칸 삭제·이름·형식 변경처럼 되돌리기 어려운 DB 변경, 새 클라우드 리소스 생성, 비용이 생길 수 있는 작업. 이때도 단계마다 한 번에 묶어서 묻는다.
- **DB 변경 방법(Supabase CLI)**: DB 변경은 `supabase/migrations/`에 파일로 만들고(`npx supabase migration new 이름`) `npx supabase db push --remote --yes`로 적용한다(이 CLI 버전은 기본이 로컬 DB라 `--remote`가 필요하고, 에이전트 실행에선 `--yes`가 있어야 한다. 이력 확인은 `npx supabase migration list --remote`, 미리보기는 `db push --remote --dry-run`). 파일 이름의 앞 숫자(버전)는 DB 이력(`supabase_migrations.schema_migrations`)과 같아야 한다. MCP(Supabase)는 **조회에만** 쓴다: `list_tables`, `list_migrations`, `execute_sql`로 SELECT, `get_advisors`. `apply_migration`·변경성 SQL은 쓰지 않는다.
  - 정책·함수·제약·칸은 `DROP 후 CREATE` 대신 `CREATE OR REPLACE` / `IF NOT EXISTS` / `ALTER`로 쓴다(다시 실행해도 안전하게).
  - 실제 데이터를 지우는 `DELETE`, `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`는 적용 전에 **반드시 나에게 확인**받는다(무엇이 몇 건 지워지는지 함께). 승인 없이 `db push`하는 것은 이런 문장이 없는 추가형 마이그레이션만.
  - CLI 로그인 토큰·DB 비밀번호는 커밋되지 않는 곳(`supabase/.env`, `.env.local` 등)에만 둔다.
- DB를 바꿨으면 Security Advisor(`get_advisors`)와 RLS(등록자만 접근)를 확인하고, 앱 코드보다 DB를 먼저 `npx supabase db push`로 적용한 뒤 git push한다.
- 비밀키(`.env*`)는 커밋하지 않는다.
- 규칙이 모호하면 추측해서 구현하지 말고 질문한다. 결정된 내용은 SPEC.md에 반영한다.

## 폴더 구조 (권장)
```
src/
  engine/        # 순수 함수: schedule.ts, offset.ts, makeup.ts, validate.ts, types.ts (+ *.test.ts)
  data/holidays/ # 2026.ts, 2027.ts ...
  features/
    plan/        # 회차 계획 탭
    export/      # 달력 만들기 탭
    settings/    # 설정 탭
  storage/       # Repository 인터페이스, localStorage 구현, (4단계) Supabase 구현
  components/    # 공통 UI
docs/SPEC.md
```
