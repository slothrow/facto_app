# 보고서: 보강데이 시간 늘리기·줄이기 (PROMPTS_24)

## 1. 요구 카드
보강데이 시간이 10:00~2:00로 코드에 박혀 있어 3시까지 하는 날을 못 잡음 → 기본 시간을 설정에서, 그날만은 날짜 시트에서 바꾸게.

## 2. 바뀐 파일
- `src/features/makeup/makeupModel.ts`: `MakeupHours`, `defaultMakeupHours`, `makeupHoursFor`, `withDayHours`, `bookingsOutside`, `slotsForDay`·`daySlots`가 시간을 받음
- `src/features/makeup/MakeupHoursEditor.tsx`(시작·끝 스테퍼), `MakeupHoursSection.tsx`(⚙ 설정 구역)
- `src/features/plan/SaturdayMakeup.tsx`(날짜 시트 맨 위 한 줄·펼침·기본으로·밖 예약 안내, 타임 옮기기 목록도 그날 시간), `PlanSettingsPage.tsx`
- `src/components/TimeStepper.tsx`(`stepMin` 추가, 기본 10분 그대로), `src/storage/types.ts`(`settings.makeup`)
- 테스트 `makeup.test.ts` 7개 추가

## 3. 점검표
- F1 기본 시간 설정(⚙ 체험/보강 설정 "보강데이 시간", 30분 스테퍼, 기본 10:00~2:00): 했음
- F2 그날만 바꾸기("10:00 ~ 3:00 · 이 날만 / 시간 바꾸기" → 스테퍼 + [기본으로], 타임 즉시 늘고 줄어듦): 했음
- F3 줄일 때 예약 보호(밖 예약 타임은 앞·뒤 모두 계속 보임, "2:00·2:30 예약 2명이 시간 밖에 있어요", 삭제 없음): 했음
- F4 저장 위치: 기존 설정 데이터(`settings` JSON)에 선택 필드 `makeup: {start?, end?, days?: {날짜: {start,end}}}` 추가. 필드가 없으면 기본 → 예전 데이터 그대로. DB 변경·마이그레이션 없음: 했음
- F5 다른 곳 반영: 달력 칸 칩은 예약 범위 표시 그대로. 안내 달력·보강 안내 문구에는 보강데이 시간이 들어가는 곳이 없음(점검함, "30분 예약"만 있음). 표기는 12시간제: 했음(바꿀 곳 없음)

## 4. 테스트
`npm test` 544개 통과(기본 10~2 / 그날 10~3 / 9:30~1:00 / 줄였는데 밖 예약 / 예전 데이터 / 기본과 같으면 저장 안 함 / 뒤집힌 값 / monthMakeup). 타입·빌드 통과.
impeccable detect(`#/plan/settings`): nested-cards 1건 — 기존 행사·요일반 항목 카드이고 이번 변경과 무관.

## 5. DB
변경 없음.

## 6. 어긋난 점
- 끝 시간 범위는 7:00~8:00(오후)로 제한(시작 최소 7:00, 끝 최대 20:00).
- 시간 변경은 달력 확정(🔒) 여부와 상관없이 저장됨(설정 데이터라서).

## 7. 질문
없음.

## 8. 커밋·배포
캡처: `docs/screens/2026-12-04-makeup-hours-24/`(80 설정, 81 달력, 82 기본, 83 펼침, 84 3시까지, 85 줄였을 때 밖 예약 안내, 86 달력). 커밋 `56128a1`, 푸시 완료, Vercel 배포 상태 success.
