import { describe, expect, it } from 'vitest';
import { emptyRoster, type ClassRow, type RosterData } from '../../storage/rosterTypes.ts';
import { BLOCK_LONG_PX, classHeaderParts, classSummaryOf, rosterSummary, splitStudentsByStatus } from './rosterModel.ts';
import { blankStudent } from './students/studentModel.ts';

const TODAY = '2026-12-04';
const cls = (id: string, weekday: 1 | 2 | 3 | 4 | 5, startTime: string): ClassRow => ({ id, weekday, startTime, gradeCode: 8, gradeBasisYear: 2026, alias: null, openedOn: null, closedOn: null, memo: null });
const st = (id: string, name: string, p: Partial<ReturnType<typeof blankStudent>> = {}) => ({ ...blankStudent(name, '2026-03-02'), id, ...p });
const enr = (id: string, studentId: string, classId: string) => ({ id, studentId, classId, startDate: '2026-03-02', endDate: null });

describe('시간표 머리줄', () => {
  it(':30·:40 시작과 인원, 90분 수업 표시', () => {
    expect(classHeaderParts(cls('a', 1, '14:30'), 4, 50)).toEqual({ time: '2:30', grade: '', count: '4/4', long: null });
    expect(classHeaderParts(cls('a', 1, '15:30'), 3, 50, 7)).toMatchObject({ time: '3:30', grade: '초1', count: '3/4' });
    expect(classHeaderParts(cls('b', 2, '16:40'), 3, 50)).toEqual({ time: '4:40', grade: '', count: '3/4', long: null });
    expect(classHeaderParts(cls('c', 3, '15:30'), 2, 90)).toEqual({ time: '3:30', grade: '', count: '2/4', long: '90분' });
  });
});

describe('한 학생 두 반', () => {
  const r = (): RosterData => ({
    ...emptyRoster(),
    classes: [cls('a', 2, '15:30'), cls('b', 2, '16:30')],
    students: [st('s1', '가'), st('s2', '나')],
    enrollments: [enr('e1', 's1', 'a'), enr('e2', 's1', 'b'), enr('e3', 's2', 'a')],
  });
  it('인원 계산·반 요약이 두 반 모두에서 맞다', () => {
    const roster = r();
    expect(rosterSummary(roster, roster.classes, TODAY)).toMatchObject({ classes: 2, students: 2, vacancies: 3 + 2 });
    expect(classSummaryOf(roster, 's1', TODAY)).toBe('화 3:30 / 화 4:30');
  });
  it('요일이 달라도 같은 시간이면 요일을 묶는다', () => {
    const roster = { ...r(), classes: [cls('a', 2, '15:30'), cls('b', 4, '15:30')], enrollments: [enr('e1', 's1', 'a'), enr('e2', 's1', 'b')] };
    expect(classSummaryOf(roster, 's1', TODAY)).toBe('화·목 3:30');
  });
});

describe('시간표 맨 아래 숫자', () => {
  it('반·학생(재원)·빈자리·대기(진행 중만)', () => {
    const roster: RosterData = {
      ...emptyRoster(),
      classes: [cls('a', 1, '14:30'), cls('b', 1, '15:30')],
      students: [st('s1', '가'), st('s2', '나'), st('s3', '다', { status: 'left', statusFrom: '2026-10-01' }), st('s4', '라', { status: 'paused', statusFrom: '2026-11-01', statusTo: null })],
      enrollments: [enr('e1', 's1', 'a'), enr('e2', 's2', 'a'), enr('e3', 's2', 'b')],
      waitlist: [
        { id: 'w1', stage: 'inquiry' },
        { id: 'w2', stage: 'trial_booked' },
        { id: 'w3', stage: 'dropped' },
      ] as unknown as RosterData['waitlist'],
    };
    const sum = rosterSummary(roster, roster.classes, TODAY);
    expect(sum).toEqual({ classes: 2, students: 2, vacancies: 2 + 3, waiting: 2 });
  });
});

describe('학생 목록 나누기', () => {
  it('재원 / 휴원 / 퇴원 분리, 이름순', () => {
    const list = [
      st('a', '다'),
      st('b', '가'),
      st('c', '나', { status: 'paused', statusFrom: '2026-11-01', statusTo: null }),
      st('d', '라', { status: 'left', statusFrom: '2026-10-01' }),
    ];
    const g = splitStudentsByStatus(list, TODAY);
    expect(g.active.map((s) => s.id)).toEqual(['b', 'a']);
    expect(g.paused.map((s) => s.id)).toEqual(['c']);
    expect(g.left.map((s) => s.id)).toEqual(['d']);
  });
});

import { cleanContacts, contactsOf, nameFieldOf, planEnroll, setPrimaryContact } from './students/studentModel.ts';

describe('연락처', () => {
  const g = (relation: 'mom' | 'dad' | 'student' | 'other', phone: string, isPrimary = false) => ({ name: '', relation, phone, isPrimary });
  it('★로 기본을 바꾸면 하나만 기본', () => {
    const list = [g('mom', '01011112222', true), g('dad', '01033334444'), g('student', '01055556666')];
    const next = setPrimaryContact(list, 1);
    expect(next.map((x) => x.isPrimary)).toEqual([false, true, false]);
  });
  it('학생 본인 연락처는 관계 "학생" 연락처로 보이고, 이미 있으면 중복되지 않는다', () => {
    const s = { guardians: [g('mom', '01011112222', true)], studentPhone: '010-5555-6666' };
    expect(contactsOf(s).map((x) => [x.relation, x.phone])).toEqual([['mom', '01011112222'], ['student', '01055556666']]);
    expect(contactsOf({ guardians: contactsOf(s), studentPhone: '01055556666' })).toHaveLength(2);
  });
  it('저장 전 정리: 빈 줄 제거, 번호는 숫자만, 기본이 없으면 첫 번째', () => {
    const out = cleanContacts([g('mom', '010-1111-2222'), { ...g('dad', ''), name: '' }, g('other', '01099998888')]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ phone: '01011112222', isPrimary: true });
  });
});

describe('이름 칸(카톡 검색어 합치기)', () => {
  it('검색어가 이름으로 시작하고 다르면 검색어를 이름 칸에 보여 준다', () => {
    expect(nameFieldOf({ name: '박선우', kakaoSearch: '박선우 초3' })).toBe('박선우 초3');
  });
  it('검색어가 없거나 같거나 이름으로 시작하지 않으면 이름 그대로', () => {
    expect(nameFieldOf({ name: '박선우', kakaoSearch: null })).toBe('박선우');
    expect(nameFieldOf({ name: '박선우', kakaoSearch: '박선우' })).toBe('박선우');
    expect(nameFieldOf({ name: '박선우', kakaoSearch: '선우맘' })).toBe('박선우');
  });
});

describe('반 배정 두 번째 반(한 학생 두 반)', () => {
  const roster = (): RosterData => ({
    ...emptyRoster(),
    classes: [cls('a', 2, '15:30'), cls('b', 2, '16:30'), cls('c', 4, '15:30')],
    students: [st('s1', '가')],
    enrollments: [enr('e1', 's1', 'a')],
  });
  it('keepOthers: 다른 반은 그대로 두고 하나 더', () => {
    const r = roster();
    const change = planEnroll(r, 's1', r.classes[1], '2026-12-04', TODAY, { keepOthers: true });
    expect(change.upsert?.enrollments).toHaveLength(1);
    expect(change.upsert?.enrollments?.[0]).toMatchObject({ classId: 'b', endDate: null });
    expect(change.remove?.enrollments ?? []).toHaveLength(0);
  });
  it('이미 그 반이면 아무것도 하지 않는다', () => {
    const r = roster();
    expect(planEnroll(r, 's1', r.classes[0], '2026-12-04', TODAY, { keepOthers: true })).toEqual({});
  });
  it('fromClassId: 그 반만 끝내고 옮긴다(다른 반 배정은 그대로)', () => {
    const r = { ...roster(), enrollments: [enr('e1', 's1', 'a'), enr('e2', 's1', 'b')] };
    const change = planEnroll(r, 's1', r.classes[2], '2026-12-04', TODAY, { fromClassId: 'a' });
    const ended = (change.upsert?.enrollments ?? []).filter((e) => e.endDate !== null).map((e) => e.classId);
    expect(ended).toEqual(['a']);
    expect((change.upsert?.enrollments ?? []).some((e) => e.classId === 'c' && e.endDate === null)).toBe(true);
  });
});

import { lengthChipOf } from './classes/LessonLengthFields.tsx';
import { classEndTime } from './rosterModel.ts';

describe('수업 길이 칩 50 / 90 / 그 외', () => {
  it('50·90은 칩, 나머지(30~120)는 그 외', () => {
    expect([50, 90, 40, 120, 30].map(lengthChipOf)).toEqual(['50', '90', 'other', 'other', 'other']);
  });
  it('시작 + 길이로 끝 시각(4:30 ~ 6:00)', () => {
    expect(classEndTime({ startTime: '16:30', lessonMinutes: 90 }, () => 90)).toBe('18:00');
  });
});

import { BLOCK_HEADER_PX, BLOCK_PAD_PX, NAME_LINE_PX, firstFreeStart, layoutDayBlocks, neededBlockHeight } from './rosterModel.ts';
describe('정원 초과 반: 블록을 늘려 이름을 전부 보인다', () => {
  const U = 1.8;
  const block = (startMin: number, minutes: number, rows: number) => ({ startMin, minutes, rows, hasLongLabel: minutes !== 50 });

  it('50분 블록(90px)은 이름 4줄까지는 그대로', () => {
    expect(neededBlockHeight(4, false)).toBe(BLOCK_HEADER_PX + BLOCK_PAD_PX + 4 * NAME_LINE_PX);
    const { places } = layoutDayBlocks([block(930, 50, 4)], 810, U);
    expect(places[0].height).toBe(90);
  });

  it('정원 4에 5명·6명: 블록이 늘어나 이름 전부 들어간다', () => {
    for (const rows of [5, 6]) {
      const { places } = layoutDayBlocks([block(930, 50, rows)], 810, U);
      expect(places[0].height).toBeGreaterThanOrEqual(neededBlockHeight(rows, false));
      expect(places[0].height).toBeGreaterThan(90);
    }
  });

  it('90분 반도 이름이 많으면 늘어난다(이름 7줄까지는 그대로)', () => {
    expect(layoutDayBlocks([block(930, 90, 7)], 810, U).places[0].height).toBe(162);
    expect(layoutDayBlocks([block(930, 90, 9)], 810, U).places[0].height).toBeGreaterThan(162);
  });

  it('늘어난 블록 아래의 같은 요일 블록은 겹치지 않게 밀려 내려간다', () => {
    // 수 3:30(6명) 바로 아래 4:30 반: 블록 사이 간격(10분 = 18px)보다 더 늘어나면 아래 블록이 내려간다
    const { places, bottom } = layoutDayBlocks([block(930, 50, 6), block(990, 50, 4)], 810, U);
    expect(places[1].top).toBeGreaterThanOrEqual(places[0].top + places[0].height);
    expect(places[1].top).toBeGreaterThan((990 - 810) * U); // 원래 위치보다 아래
    expect(bottom).toBe(places[1].top + places[1].height);
    // 5명은 10분 간격 안에서 들어가 아래 블록이 제자리
    const five = layoutDayBlocks([block(930, 50, 5), block(990, 50, 4)], 810, U);
    expect(five.places[1].top).toBe((990 - 810) * U);
  });

  it('안 늘어나면 아래 블록은 제자리, 다른 열(다른 호출)은 영향 없음', () => {
    const a = layoutDayBlocks([block(930, 50, 4), block(990, 50, 4)], 810, U);
    expect(a.places[1].top).toBe((990 - 810) * U);
    const other = layoutDayBlocks([block(930, 50, 4)], 810, U);
    expect(other.places[0].top).toBe(a.places[0].top);
  });
});

describe('새 반 기본 시작 시각', () => {
  const classes = [cls('a', 1, '16:30'), cls('b', 1, '17:30')];
  it('겹치는 시각은 건너뛰고 겹치지 않는 첫 시각', () => {
    const times = ['16:30', '16:40', '17:30', '18:30'];
    expect(firstFreeStart(classes, 1, 50, TODAY, times, '16:30')).toBe('18:30');
  });
  it('다른 요일은 영향 없다', () => {
    expect(firstFreeStart(classes, 2, 50, TODAY, ['16:30', '17:30'], '16:30')).toBe('16:30');
  });
});

describe('90분 반 아래 줄(L3)', () => {
  it('길이가 다른 반은 아래 줄(13px)을 이름 아래에 따로 잡는다', () => {
    expect(BLOCK_LONG_PX).toBe(13);
    expect(neededBlockHeight(4, true)).toBe(neededBlockHeight(4, false) + 13);
    // 4명 90분 반: 이름 줄 + 아래 줄이 칸(162px) 안에 들어가 늘어나지 않는다
    const { places } = layoutDayBlocks([{ startMin: 930, minutes: 90, rows: 4, hasLongLabel: true }], 900, 1.8);
    expect(places[0].height).toBe(162);
    // 7명이면 아래 줄까지 포함해 늘어난다
    const big = layoutDayBlocks([{ startMin: 930, minutes: 90, rows: 8, hasLongLabel: true }], 900, 1.8);
    expect(big.places[0].height).toBe(neededBlockHeight(8, true));
  });
});
