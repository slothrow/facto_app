// 반편성 연습판·실제 시간표 옮기기 계산 (PROMPTS_26)
import { describe, expect, it } from 'vitest';
import { liveClasses } from '../../../engine/simulator/index.ts';
import { redirectFor } from '../../../app/router.ts';
import { applyChange, emptyRoster, type ClassRow, type SimClassRow } from '../../../storage/rosterTypes.ts';
import { blankStudent } from '../students/studentModel.ts';
import { draftInsertChange, draftOf } from '../../simulator/simModel.ts';
import { addBoardClass, addBoardNames, dropBoardClass, dropBoardMember, eraseBoardClass, memberText, visibleMembers } from '../../simulator/boardOps.ts';
import { draftFromReal } from '../../../engine/simulator/index.ts';
import { boardRange, touchStep, draftFromRealText, emptyDraft, eulReul, findSlot, latestDraftId, nextDraftName, splitNames, weekFromLabel } from './boardModel.ts';
import { mondayOf, nextMonday } from './MoveConfirm.tsx';
import { planClassMove } from './moveClass.ts';
import { layoutDayBlocks, neededBlockHeight } from '../rosterModel.ts';
import { notesExtraPx } from '../nameParts.ts';

const m = (h: number, min = 0) => h * 60 + min;
const NOW = '2026-12-09T10:00:00+09:00';
const TODAY = '2026-12-09'; // 수요일

describe('자리 찾기 findSlot', () => {
  const others = [{ startMin: m(16, 30), minutes: 50 }];
  it('안 겹치면 그대로', () => expect(findSlot(others, m(15, 30), 50)).toBe(m(15, 30)));
  it('겹치면 그 반 끝 시각으로 내려 붙는다', () => expect(findSlot(others, m(16, 40), 50)).toBe(m(17, 20)));
  it('내려간 자리도 겹치면 한 번 더 내려가고, 끝내 안 되면 null', () => {
    const o = [...others, { startMin: m(17, 20), minutes: 50 }];
    expect(findSlot(o, m(16, 40), 50)).toBe(m(18, 10));
    expect(findSlot([{ startMin: m(22, 30), minutes: 30 }], m(22, 20), 50)).toBeNull();
  });
  it('새 반: 위 반과 겹치면 끝으로 붙고, 아래 반과 겹치면 만들지 않는다', () => {
    expect(findSlot(others, m(17, 0), 50, { lowerOverlapFails: true })).toBe(m(17, 20));
    expect(findSlot(others, m(16, 0), 50, { lowerOverlapFails: true })).toBeNull();
  });
});

describe('이름 나누기·시안 이름', () => {
  it('쉼표로 나누고 띄어쓰기는 나누지 않는다', () => {
    expect(splitNames('이도현 초3, 박하윤')).toEqual(['이도현 초3', '박하윤']);
    expect(splitNames('  하나  ,, ,둘,\n셋 ')).toEqual(['하나', '둘', '셋']);
    expect(splitNames('  ,  ')).toEqual([]);
  });
  it('다음 시안 글자', () => {
    expect(nextDraftName(['2026 시안 A안'], '2026 시안 A안')).toBe('2026 시안 B안');
    expect(nextDraftName(['2026 시안 A안', '2026 시안 B안'], '2026 시안 A안')).toBe('2026 시안 C안');
    expect(nextDraftName([])).toBe('시안 A안');
  });
  it('조사', () => {
    expect(eulReul('이도현')).toBe('을');
    expect(eulReul('하윤')).toBe('을');
    expect(eulReul('지아')).toBe('를');
  });
  it('마지막으로 고친 시안', () => {
    expect(latestDraftId([{ id: 'a', editedAt: '2026-12-01' }, { id: 'b', editedAt: '2026-12-08' }])).toBe('b');
    expect(latestDraftId([])).toBeNull();
  });
});

const cls = (id: string, weekday: 1 | 2 | 3 | 4 | 5, startTime: string, gradeCode = 8): ClassRow => ({
  id, weekday, startTime, gradeCode, gradeBasisYear: 2026, alias: null, openedOn: '2026-03-02', closedOn: null, memo: null,
});

function realRoster() {
  const r = emptyRoster();
  r.classes = [cls('c2', 4, '16:40'), cls('c3', 3, '16:30')];
  const names = ['이도현', '이도현', '박하윤'];
  names.forEach((n, i) => {
    const s = { ...blankStudent(n, TODAY), id: `s${i}`, gradeCode: 8 as const, gradeBasisYear: 2026, birthday: null };
    r.students.push(s);
    r.enrollments.push({ id: `e${i}`, studentId: s.id, classId: 'c2', startDate: '2026-03-02', endDate: null });
  });
  r.progressAnchors.push({ id: 'p1', classId: 'c2', courseMonth: '2026-12', stage: 'P', unit: 3, unitWeek: 1, memo: null });
  return r;
}

describe('빈 시간표 · 지금 시간표 복사 · A안 읽기', () => {
  it('빈 시간표는 월~금 3:30·4:30·5:30 = 15반(학년 없음, 50분)', () => {
    const d = emptyDraft('2026 시안 B안', TODAY, NOW);
    expect(d.classes).toHaveLength(15);
    expect(new Set(d.classes.map((c) => c.startTime))).toEqual(new Set(['15:30', '16:30', '17:30']));
    expect(d.classes.every((c) => c.gradeCode === null && c.lessonMinutes === 50)).toBe(true);
    expect([...new Set(d.classes.map((c) => c.weekday))].sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('지금 시간표 복사: 같은 이름은 학년 글자를 붙여 구분, 학년·길이 가져옴', () => {
    const d = draftFromRealText(realRoster(), TODAY, 'B안', NOW);
    expect(d.classes).toHaveLength(2);
    const names = d.members.map((x) => x.tempName).sort();
    expect(names).toEqual(['박하윤', '이도현 초2', '이도현 초2']);
    expect(d.members.every((x) => x.studentId === null)).toBe(true);
    expect(d.classes.find((c) => c.sourceClassId === 'c2')!.gradeCode).toBe(8);
  });
  it('예전 시안(빼놓은 반·합친 반·재원생 연결·태그)이 그대로 읽힌다', () => {
    const r = realRoster();
    const old = draftFromReal(r, TODAY, '2026 시안 A안', NOW);
    const c2 = old.classes.find((c) => c.sourceClassId === 'c2')!;
    const c3 = old.classes.find((c) => c.sourceClassId === 'c3')!;
    const edited = { ...old, classes: old.classes.map((c) => (c.id === c3.id ? { ...c, removed: true } : c)), members: old.members.map((x) => (x.studentId === 's1' ? { ...x, tag: 'leaving' as const } : x)) };
    const roster = applyChange(r, draftInsertChange(edited));
    const d = draftOf(roster, old.draft.id)!;
    expect(liveClasses(d).map((c) => c.id)).toEqual([c2.id]);
    expect(visibleMembers(d, c2.id).map((x) => memberText(x, roster)).sort()).toEqual(['박하윤', '이도현']);
  });
});

describe('시안 조작', () => {
  const base = () => emptyDraft('B안', TODAY, NOW);
  it('빈 곳 누르면 50분 반, 위 반과 겹치면 끝으로 붙고 아래 반과 겹치면 안 만든다', () => {
    let d = base();
    d = { ...d, classes: d.classes.filter((c) => c.weekday !== 1) };
    const a = addBoardClass(d, 1, m(13, 30))!;
    expect(a.next.classes.find((c) => c.id === a.id)!.startTime).toBe('13:30');
    const b = addBoardClass(a.next, 1, m(14, 0))!;
    expect(b.next.classes.find((c) => c.id === b.id)!.startTime).toBe('14:20');
    expect(addBoardClass(b.next, 1, m(13, 0))).toBeNull();
  });
  it('끌어 놓기: 겹치면 바로 아래, 자리 없으면 null', () => {
    const d = base();
    const mon = d.classes.filter((c) => c.weekday === 1).sort((a, b) => a.startTime.localeCompare(b.startTime));
    const next = dropBoardClass(d, mon[0].id, 2, m(15, 40))!;
    const moved = next.classes.find((c) => c.id === mon[0].id)!;
    expect(moved.weekday).toBe(2);
    expect(moved.startTime).toBe('18:20'); // 화 3:30(~4:20)·4:30(~5:20)·5:30(~6:20)에 차례로 밀려 맨 아래
    // 하루 끝 넘어가면 null
    expect(dropBoardClass(d, mon[0].id, 2, m(22, 40))).toBeNull();
  });
  it('이름 넣기·빼기, 반 지우기(새 반은 삭제, 원래 반은 빼놓기)', () => {
    const d = base();
    const id = d.classes[0].id;
    const withNames = addBoardNames(d, id, ['이도현 초3', '박하윤']);
    expect(visibleMembers(withNames, id)).toHaveLength(2);
    const gone = dropBoardMember(withNames, withNames.members[0].id);
    expect(visibleMembers(gone, id)).toHaveLength(1);
    expect(eraseBoardClass(withNames, id).classes.some((c) => c.id === id)).toBe(false);
    const real = draftFromReal(realRoster(), TODAY, 'A안', NOW);
    const sid = real.classes[0].id;
    const erased = eraseBoardClass(real, sid);
    expect(erased.classes.find((c: SimClassRow) => c.id === sid)!.removed).toBe(true);
    expect(erased.members.length).toBe(real.members.length);
  });
});

describe('예전 주소', () => {
  it('시안 주소들은 반편성으로', () => {
    expect(redirectFor(['roster', 'sim', 'abc'])).toBe('/roster/sim');
    expect(redirectFor(['roster', 'sim', 'abc', 'apply'])).toBe('/roster/sim');
    expect(redirectFor(['roster', 'sim-compare'])).toBe('/roster/sim');
    expect(redirectFor(['roster', 'sim'])).toBeNull();
  });
});

describe('실제 시간표 날짜부터 옮기기', () => {
  const FROM = nextMonday(TODAY); // 2026-12-14
  const len = () => 50;
  it('다음 주 월요일이 기본, 날짜 앞 말', () => {
    expect(FROM).toBe('2026-12-14');
    expect(mondayOf('2026-12-09')).toBe('2026-12-07');
    expect(weekFromLabel('2026-12-14', TODAY, mondayOf)).toBe('다음 주부터');
    expect(weekFromLabel('2026-12-10', TODAY, mondayOf)).toBe('이번 주부터');
    expect(weekFromLabel('2026-12-21', TODAY, mondayOf)).toBe('12/21 주부터');
  });
  it('그 전엔 예전 시각·명단, 그날부터 새 시각·같은 명단, 진도는 이어받는다', () => {
    const r = realRoster();
    r.basicLessons.push({ id: 'b', classId: 'c2', date: '2026-12-17', title: 't', briefing: '' } as never);
    r.absences.push({ date: '2026-12-17', classId: 'c2', studentId: 's0' });
    const plan = planClassMove({ roster: r, classId: 'c2', weekday: 3, startTime: '15:30', from: FROM, today: TODAY, minutes: len });
    expect(plan.ok).toBe(true);
    expect(plan.headcount).toBe(3);
    const after = applyChange(r, plan.change);
    const old = after.classes.find((c) => c.id === 'c2')!;
    const nu = after.classes.find((c) => c.id === plan.newClassId)!;
    expect(old.closedOn).toBe(FROM);
    expect(nu.openedOn).toBe(FROM);
    expect([nu.weekday, nu.startTime, nu.gradeCode]).toEqual([3, '15:30', 8]);
    // 명단: 전날까지 예전 반, 그날부터 새 반 — 두 번 나오지 않는다
    const on = (classId: string, date: string) => after.enrollments.filter((e) => e.classId === classId && e.startDate <= date && (!e.endDate || e.endDate >= date)).length;
    expect(on('c2', '2026-12-13')).toBe(3);
    expect(on(plan.newClassId, '2026-12-13')).toBe(0);
    expect(on('c2', FROM)).toBe(0);
    expect(on(plan.newClassId, FROM)).toBe(3);
    // 진도 복사
    expect(after.progressAnchors.filter((a) => a.classId === plan.newClassId)).toHaveLength(1);
    expect(after.progressAnchors.filter((a) => a.classId === 'c2')).toHaveLength(1);
    // 요일이 바뀌면 이후 기록(베이직 계획·결석)은 기존 반에 남고 안내
    expect(plan.note).toMatch(/요일이 바뀌어/);
    expect(after.basicLessons[0].classId).toBe('c2');
  });
  it('요일이 같으면 이후 베이직 계획·결석·보강이 새 반으로 따라간다', () => {
    const r = realRoster();
    r.basicLessons.push({ id: 'b', classId: 'c2', date: '2026-12-17', title: 't', briefing: '' } as never);
    r.absences.push({ date: '2026-12-17', classId: 'c2', studentId: 's0' }, { date: '2026-12-10', classId: 'c2', studentId: 's1' });
    const plan = planClassMove({ roster: r, classId: 'c2', weekday: 4, startTime: '17:30', from: FROM, today: TODAY, minutes: len });
    const after = applyChange(r, plan.change);
    expect(after.basicLessons[0].classId).toBe(plan.newClassId);
    expect(after.absences.find((a) => a.date === '2026-12-17')!.classId).toBe(plan.newClassId);
    expect(after.absences.find((a) => a.date === '2026-12-10')!.classId).toBe('c2'); // 지난 기록은 그대로
    expect(plan.note).toBeNull();
  });
  it('오늘 이전 날짜·겹치는 자리는 막는다', () => {
    const r = realRoster();
    expect(planClassMove({ roster: r, classId: 'c2', weekday: 3, startTime: '15:30', from: '2026-12-08', today: TODAY, minutes: len }).ok).toBe(false);
    const clash = planClassMove({ roster: r, classId: 'c2', weekday: 3, startTime: '16:40', from: FROM, today: TODAY, minutes: len });
    expect(clash.ok).toBe(false);
    expect(clash.error).toBe('다른 반과 겹쳐요');
  });
});

describe('B: 격자 범위·터치 끌기·메모 높이', () => {
  it('범위: 가장 이른 반 30분 전 ~ 가장 늦은 반 끝 30분 뒤, 없으면 3:00~7:00, 더 이른 시각은 1시간씩', () => {
    expect(boardRange([])).toEqual({ start: 900, end: 1140 });
    const cs = [{ startTime: '15:30', minutes: 50 }, { startTime: '17:30', minutes: 50 }];
    expect(boardRange(cs)).toEqual({ start: 900, end: 1140 });
    expect(boardRange(cs, 1)).toEqual({ start: 840, end: 1140 });
    expect(boardRange([{ startTime: '14:40', minutes: 50 }])).toEqual({ start: 840, end: 960 });
    expect(boardRange(cs, 20).start).toBe(360);
  });
  it('터치 끌기: 기다리기 전에 움직이면 포기(스크롤), 가만히 있다가 움직이면 끌기', () => {
    expect(touchStep({ active: false, immediate: false, moved: 20, waited: false })).toBe('abort');
    expect(touchStep({ active: false, immediate: false, moved: 3, waited: false })).toBe('wait');
    expect(touchStep({ active: true, immediate: false, moved: 80, waited: true })).toBe('drag');
    expect(touchStep({ active: false, immediate: true, moved: 3, waited: false })).toBe('wait');
    expect(touchStep({ active: false, immediate: true, moved: 12, waited: false })).toBe('start');
  });
  it('아래 줄 메모가 있으면 반 칸이 길어지고 아래 반이 밀린다', () => {
    const extra = notesExtraPx(['안이서 금만 가능', '이지호 라퍼스트#다른학원']);
    expect(extra).toBe(14 * 3);
    const base = layoutDayBlocks([{ startMin: 930, minutes: 50, rows: 4, hasLongLabel: false }, { startMin: 990, minutes: 50, rows: 1, hasLongLabel: false }], 900, 1.8);
    const withNote = layoutDayBlocks([{ startMin: 930, minutes: 50, rows: 4, hasLongLabel: false, extraPx: extra }, { startMin: 990, minutes: 50, rows: 1, hasLongLabel: false }], 900, 1.8);
    expect(withNote.places[0].height).toBe(Math.max(90, neededBlockHeight(4, false, extra)));
    expect(withNote.places[0].height).toBeGreaterThan(base.places[0].height);
    expect(withNote.places[1].top).toBeGreaterThanOrEqual(withNote.places[0].top + withNote.places[0].height);
  });
});
