import { describe, expect, it } from 'vitest';
import type { KidBlockItemRow, KidBlockRow, KidCategoryRow, KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { freeMinutes, homeworkMinutes } from '../../engine/harin/index.ts';
import { homeworkPlaces } from './harinModel.ts';
import { applyEditEntry, applyNewEntry, checkDays, lengthForHomeworks, shortNameOf, type EntryForm } from './entryModel.ts';

const cat: KidCategoryRow = { id: 'study', name: '숙제', color: '#bae6fd', emoji: '✏️', isTravel: false, isActivity: false, defaultMinutes: 50, sort: 5 };
const hw = (id: string, minutes: number | null): KidHomeworkRow => ({ id, name: `숙제${id}`, subject: 'math', emoji: '', minutes, memo: null, active: true, weekdays: [], specificDates: [], dayMemos: {}, activityId: null, sort: 1 });
const blk = (id: string, weekday: number, s: string, e: string): KidBlockRow => ({ id, timetableId: 't', weekday, startTime: s, endTime: e, categoryId: 'study', activityId: null, title: null, memo: null, travelBeforeOverride: null, travelAfterOverride: null });
const form = (o: Partial<EntryForm> = {}): EntryForm => ({ category: cat, activityId: null, title: '', shortName: '', homeworkIds: [], days: [3], start: '20:00', end: '20:40', ...o });
const limit = { start: 13 * 60, end: 23 * 60 };

describe('새 일정', () => {
  it('요일 여러 개에 같은 시간으로 넣고, 겹치는 요일은 건너뛴다', () => {
    const r = applyNewEntry({ timetableId: 't', blocks: [blk('x', 5, '19:50', '20:20')], items: [], form: form({ days: [3, 5], homeworkIds: ['a', 'b'] }), homeworks: [hw('a', 20), hw('b', 20)], limit });
    expect(r.added).toEqual([3]);
    expect(r.skipped.map((s) => s.day)).toEqual([5]);
    expect(r.blocks).toHaveLength(2);
    expect(r.items.map((i) => i.homeworkId)).toEqual(['a', 'b']);
    expect(r.items.every((i) => r.blocks.some((b) => b.id === i.blockId))).toBe(true);
  });
  it('범위 밖이면 못 넣는다', () => {
    const r = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: form({ start: '12:00', end: '12:40' }), homeworks: [], limit });
    expect(r.added).toEqual([]);
    expect(r.skipped).toHaveLength(1);
  });
  it('이름이 5자를 넘으면 짧은 이름(없으면 앞 5자)', () => {
    expect(shortNameOf('도서관', '')).toBeNull();
    expect(shortNameOf('라포영어학원수업', '')).toBe('라포영어학');
    expect(shortNameOf('라포영어학원수업', '라포영어')).toBe('라포영어');
  });
});

describe('일정 고치기', () => {
  const b1 = blk('b1', 1, '16:00', '17:00');
  const items: KidBlockItemRow[] = [
    { id: 'i1', blockId: 'b1', homeworkId: 'a', title: '숙제a', minutes: 20, sort: 1 },
    { id: 'i2', blockId: 'b1', homeworkId: null, title: '직접', minutes: null, sort: 2 },
  ];
  it('고른 숙제와 맞추고 직접 적은 할 일은 둔다', () => {
    const r = applyEditEntry({ block: b1, blocks: [b1], items, form: form({ days: [1], start: '16:00', end: '17:00', homeworkIds: ['b'] }), homeworks: [hw('a', 20), hw('b', 30)], limit });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.items.map((i) => i.title)).toEqual(['직접', '숙제b']);
  });
  it('요일을 더 고르면 복사(할 일도 함께)', () => {
    const r = applyEditEntry({ block: b1, blocks: [b1, blk('c', 4, '16:30', '17:30')], items, form: form({ days: [1, 2, 4], start: '16:00', end: '17:00', homeworkIds: ['a'] }), homeworks: [hw('a', 20)], limit });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.copied).toEqual([2]);
    expect(r.skipped.map((s) => s.day)).toEqual([4]);
    expect(r.blocks.filter((b) => b.weekday === 2)).toHaveLength(1);
    expect(r.items.filter((i) => i.blockId !== 'b1')).toHaveLength(2);
  });
  it('자기 자신과는 겹침으로 안 본다', () => {
    const c = checkDays({ blocks: [b1], ignoreId: 'b1', days: [1], start: '16:10', end: '17:00', limit });
    expect(c[0].placement.ok).toBe(true);
  });
  it('겹치게 고치면 막는다', () => {
    const r = applyEditEntry({ block: b1, blocks: [b1, blk('c', 1, '17:00', '18:00')], items, form: form({ days: [1], start: '16:00', end: '17:30' }), homeworks: [], limit });
    expect(r.ok).toBe(false);
  });
});

describe('숙제 메모', () => {
  it('새 일정·고치기에서 메모가 칸(할 일)에 저장된다', () => {
    const n = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: form({ homeworkIds: ['a'], memos: { a: ' 1~10쪽 ' } }), homeworks: [hw('a', 20)], limit });
    expect(n.items[0].memo).toBe('1~10쪽');
    const b = n.blocks[0];
    const r = applyEditEntry({ block: b, blocks: n.blocks, items: n.items, form: form({ days: [3], homeworkIds: ['a'], memos: { a: '' } }), homeworks: [hw('a', 20)], limit });
    expect(r.ok && r.items[0].memo).toBeNull();
  });
});

describe('기본 길이', () => {
  it('숙제 합계(10분 올림, 30~120분)', () => {
    expect(lengthForHomeworks([hw('a', 15), hw('b', 20)], 50)).toBe(40);
    expect(lengthForHomeworks([hw('a', 5)], 50)).toBe(30);
    expect(lengthForHomeworks([], 50)).toBe(50);
  });
});

describe('학원·장소 블록 안 숙제', () => {
  const academy: KidCategoryRow = { id: 'acad', name: '학원', color: '#fbcfe8', emoji: '🏫', isTravel: false, isActivity: true, defaultMinutes: 50, sort: 1 };
  const acadForm = (o: Partial<EntryForm> = {}): EntryForm => ({ category: academy, activityId: 'lapo', title: '', shortName: '', homeworkIds: ['a', 'b'], days: [3], start: '14:30', end: '16:00', ...o });
  it('학원 블록 + 숙제 2개를 저장하면 블록 하나와 연결된 숙제 2개가 생기고 학원 시간은 그대로', () => {
    const r = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: acadForm(), homeworks: [hw('a', 20), hw('b', 30)], limit });
    expect(r.blocks).toHaveLength(1);
    expect(r.blocks[0]).toMatchObject({ activityId: 'lapo', startTime: '14:30', endTime: '16:00' });
    expect(r.items.map((i) => i.homeworkId)).toEqual(['a', 'b']);
    expect(r.items.every((i) => i.blockId === r.blocks[0].id)).toBe(true);
  });
  it('숙제를 안 골라도 저장된다', () => {
    const r = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: acadForm({ homeworkIds: [] }), homeworks: [hw('a', 20)], limit });
    expect(r.blocks).toHaveLength(1);
    expect(r.items).toHaveLength(0);
  });
  it('요일 여러 개에 같은 학원 블록 + 숙제가 복사된다', () => {
    const r = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: acadForm({ days: [1, 3, 5] }), homeworks: [hw('a', 20), hw('b', 30)], limit });
    expect(r.added).toEqual([1, 3, 5]);
    expect(r.items).toHaveLength(6);
  });
  it('고치기: 숙제 바꾸기 + 다른 요일에 복사(할 일 포함)', () => {
    const n = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: acadForm({ homeworkIds: ['a'] }), homeworks: [hw('a', 20), hw('b', 30)], limit });
    const r = applyEditEntry({ block: n.blocks[0], blocks: n.blocks, items: n.items, form: acadForm({ days: [3, 4], homeworkIds: ['b'] }), homeworks: [hw('a', 20), hw('b', 30)], limit });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.copied).toEqual([4]);
    expect(r.items.map((i) => i.homeworkId).sort()).toEqual(['b', 'b']);
  });
  it('합계: 학원 안 숙제도 그날 숙제 분에 들어가고 빈 시간은 안 바뀐다', () => {
    const n = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: acadForm(), homeworks: [hw('a', 20), hw('b', 30)], limit });
    expect(homeworkMinutes(n.blocks, n.items)).toBe(50);
    expect(freeMinutes(n.blocks)).toBe(0);
  });
  it('숙제 목록 위치: "수 라포영어"처럼 학원 안 숙제도 나온다', () => {
    const n = applyNewEntry({ timetableId: 't', blocks: [], items: [], form: acadForm({ homeworkIds: ['a'] }), homeworks: [hw('a', 20)], limit });
    const places = homeworkPlaces({
      homeworkId: 'a', timetableId: 't', blocks: n.blocks, items: n.items, categories: [academy], weekend: [],
      activities: [{ id: 'lapo', name: '라포영어학원수업', shortName: '라포영어', emoji: '🔤', color: '#D7E8F8', place: null, memo: null, travelMinutes: 20, isHome: false, sort: 1 }],
    });
    expect(places).toBe('수 라포영어');
  });
});
