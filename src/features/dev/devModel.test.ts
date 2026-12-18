import { describe, expect, it } from 'vitest';
import type { DevRequestCommentRow, DevRequestRow } from '../../storage/rosterTypes.ts';
import { isCommentDone, markCommentDone, menuActions, undoCommentDone, chatItems, copyText, developerBadge, devBadgeCount, makeComment, makeRequest, markDone, stamp, statusOf, teacherBadge, undoDone } from './devModel.ts';

const NOW = new Date('2026-12-18T03:00:00Z');
const req = (p: Partial<DevRequestRow> = {}): DevRequestRow => ({ id: 'r1', text: '글', done: false, doneAt: null, sort: 1, createdBy: 'u1', createdAt: '2026-12-01T00:00:00Z', kind: 'request', status: 'open', ...p });
const cm = (p: Partial<DevRequestCommentRow> = {}): DevRequestCommentRow => ({ id: 'c1', requestId: 'r1', body: '답', marksDone: false, createdBy: 'u2', authorRole: 'developer', createdAt: '2026-12-02T00:00:00Z', ...p });
const roster = (reqs: DevRequestRow[], comments: DevRequestCommentRow[] = []) => ({ devRequests: reqs, devRequestComments: comments });

describe('앱개선 글·완료', () => {
  it('새 글: 원장님은 요청, 개발자는 제안. 빈 글은 만들지 않는다', () => {
    expect(makeRequest([], '  ', NOW, 'u', 'teacher')).toBeNull();
    expect(makeRequest([], '고쳐 주세요', NOW, 'u', 'teacher')).toMatchObject({ kind: 'request', status: 'open' });
    expect(makeRequest([req()], '이렇게 하면?', NOW, 'd', 'developer')).toMatchObject({ kind: 'proposal', status: 'open', sort: 2 });
  });

  it('[완료] → done + 시각, [완료 취소] → 다시 open', () => {
    const d = markDone(req(), NOW);
    expect(d).toMatchObject({ status: 'done', done: true, doneAt: NOW.toISOString() });
    expect(undoDone(d)).toMatchObject({ status: 'open', done: false, doneAt: null });
  });

  it('답글은 글의 상태를 바꾸지 않고, 빈 답글은 만들지 않는다', () => {
    expect(makeComment(req(), { body: ' ', role: 'developer', name: null, userId: 'd' }, NOW)).toBeNull();
    expect(makeComment(req(), { body: '고쳤어요', role: 'developer', name: null, userId: 'd' }, NOW)).toMatchObject({ requestId: 'r1', authorRole: 'developer', body: '고쳤어요' });
  });

  it('예전 행도 읽는다: status 없음 → done 값, check(확인 부탁)는 그냥 안 고친 글', () => {
    expect(statusOf(req({ status: undefined, done: true }))).toBe('done');
    expect(statusOf(req({ status: undefined }))).toBe('open');
    expect(statusOf(req({ status: 'check' }))).toBe('open');
  });

  it('시각 표시는 "12/18 9:23"', () => {
    expect(stamp('2026-12-18T00:23:00+09:00')).toMatch(/^12\/1[78] \d{1,2}:23$/);
  });
});

describe('대화방 순서', () => {
  it('오래된 글이 위, 맨 아래가 최신. 답글은 글 바로 아래(오래된 순)', () => {
    const rows = [req({ id: 'b', createdAt: '2026-12-10T00:00:00Z' }), req({ id: 'a', createdAt: '2026-12-05T00:00:00Z' }), req({ id: 'c', createdAt: '2026-12-15T00:00:00Z', kind: 'proposal' })];
    const comments = [cm({ id: 'x2', requestId: 'a', createdAt: '2026-12-16T00:00:00Z' }), cm({ id: 'x1', requestId: 'a', createdAt: '2026-12-11T00:00:00Z' })];
    const items = chatItems(roster(rows, comments), false);
    expect(items.map((i) => i.request.id)).toEqual(['a', 'b', 'c']);
    expect(items[0].replies.map((c) => c.id)).toEqual(['x1', 'x2']);
  });

  it('시각 표기(Z·+00:00·+09:00, 소수초 유무)가 섞여도 시간 순서가 맞고, 완료·완료 취소로 자리가 안 바뀐다', () => {
    const rows = [
      req({ id: 'a', createdAt: '2026-12-04T08:31:18+00:00' }),
      req({ id: 'b', createdAt: '2026-12-04T08:31:18.845+00:00' }),
      req({ id: 'c', createdAt: '2026-12-04T17:40:00+09:00' }),
      req({ id: 'd', createdAt: '2026-12-09T15:21:50.227Z', kind: 'proposal' }),
    ];
    const ids = (rs: DevRequestRow[]) => chatItems(roster(rs), false).map((i) => i.request.id);
    expect(ids(rows)).toEqual(['a', 'b', 'c', 'd']);
    const toggled = rows.map((r) => (r.id === 'b' ? undoDone(markDone(r, NOW)) : r));
    expect(ids(toggled)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('[안 고친 것만]이면 완료 글을 숨긴다', () => {
    const rows = [req({ id: 'a' }), req({ id: 'b', status: 'done', done: true, doneAt: '2026-12-12T00:00:00Z' }), req({ id: 'c', status: 'check' })];
    expect(chatItems(roster(rows), true).map((i) => i.request.id)).toEqual(['a', 'c']);
    expect(chatItems(roster(rows), false)).toHaveLength(3);
  });
});

describe('탭 숫자(K5)', () => {
  const seen = '2026-12-10T00:00:00Z';

  it('개발자 빨간 숫자 = 본 뒤 원장님이 쓴 글 + 원장님 답글 (개발자 글·답글은 세지 않는다)', () => {
    const r = roster(
      [
        req({ id: 'old', createdAt: '2026-12-09T00:00:00Z' }),
        req({ id: 'new1', createdAt: '2026-12-11T00:00:00Z' }),
        req({ id: 'new2', createdAt: '2026-12-12T00:00:00Z', status: 'done', done: true, doneAt: '2026-12-13T00:00:00Z' }),
        req({ id: 'mine', kind: 'proposal', createdAt: '2026-12-12T00:00:00Z' }),
      ],
      [cm({ id: 't', authorRole: 'teacher', createdAt: '2026-12-14T00:00:00Z' }), cm({ id: 'tOld', authorRole: 'teacher', createdAt: '2026-12-08T00:00:00Z' }), cm({ id: 'd', authorRole: 'developer', createdAt: '2026-12-14T00:00:00Z' })],
    );
    expect(developerBadge(r, seen)).toBe(3);
    expect(devBadgeCount(r, 'developer', seen)).toBe(3);
  });

  it('원장님 초록 숫자 = 본 뒤 개발자가 [완료]한 글 + 개발자 답글 (개발자 새 글·원장님 글은 세지 않는다)', () => {
    const r = roster(
      [
        req({ id: 'a', status: 'done', done: true, doneAt: '2026-12-11T00:00:00Z' }),
        req({ id: 'b', status: 'done', done: true, doneAt: '2026-12-09T00:00:00Z' }),
        req({ id: 'c', createdAt: '2026-12-12T00:00:00Z' }),
        req({ id: 'p', kind: 'proposal', createdAt: '2026-12-12T00:00:00Z' }),
      ],
      [cm({ id: 'd1', createdAt: '2026-12-12T00:00:00Z' }), cm({ id: 'd2', createdAt: '2026-12-02T00:00:00Z' }), cm({ id: 't1', authorRole: 'teacher', createdAt: '2026-12-12T00:00:00Z' })],
    );
    expect(teacherBadge(r, seen)).toBe(2);
    expect(devBadgeCount(r, 'teacher', seen)).toBe(2);
  });

  it('개발자 제안을 [완료]해도 원장님 초록 숫자에는 안 센다', () => {
    const r = roster([req({ id: 'p', kind: 'proposal', status: 'done', done: true, doneAt: '2026-12-11T00:00:00Z' }), req({ id: 'a', status: 'done', done: true, doneAt: '2026-12-11T00:00:00Z' })]);
    expect(teacherBadge(r, seen)).toBe(1);
  });

  it('완료를 취소하면 초록 숫자에서 빠진다. 처음 보는 기기: 원장님 0, 개발자는 안 고친 글만', () => {
    const undone = roster([req({ id: 'a', status: 'done', done: true, doneAt: '2026-12-11T00:00:00Z' })]);
    expect(teacherBadge(roster([undoDone(undone.devRequests[0])]), seen)).toBe(0);
    const all = roster([req({ id: 'a' }), req({ id: 'b', status: 'done', done: true, doneAt: '2026-12-11T00:00:00Z' })], [cm({ authorRole: 'developer' })]);
    expect(teacherBadge(all, null)).toBe(0);
    expect(developerBadge(all, null)).toBe(1);
  });
});

describe('시각 비교', () => {
  it('Z·+09:00 표기가 섞여도 시간값으로 비교한다', () => {
    const r = roster([req({ id: 'a', createdAt: '2026-12-18T09:23:00+09:00' })]);
    // 09:23 KST = 00:23Z → 01:30Z에 본 뒤가 아니다
    expect(developerBadge(r, '2026-12-18T01:30:00.000Z')).toBe(0);
    expect(developerBadge(r, '2026-12-18T00:00:00.000Z')).toBe(1);
  });
});

describe('안 고친 것 복사', () => {
  it('완료 안 된 위쪽 글(원장님 요청 + 개발자 제안) + 그 답글만, 완료 글은 뺀다', () => {
    const text = copyText(
      [req({ id: 'a', text: '첫 줄\n둘째 줄' }), req({ id: 'p', kind: 'proposal', text: '제안', sort: 2 }), req({ id: 'z', status: 'done', done: true, text: '끝' })],
      [cm({ requestId: 'a', body: '답글' })],
    );
    expect(text).toContain('- 첫 줄\n  둘째 줄');
    expect(text).toContain('개발자: 답글');
    expect(text).toContain('- [제안] 제안');
    expect(text).not.toContain('끝');
  });
});

describe('메뉴 시트 항목(31단계)', () => {
  it('개발자: 남의 글 = 완료·답글·닫기, 내 글 = 완료·답글·고치기·지우기·닫기, 완료된 글은 "완료 취소"', () => {
    expect(menuActions({ role: 'developer', mine: false, done: false })).toEqual(['done', 'reply', 'close']);
    expect(menuActions({ role: 'developer', mine: true, done: false })).toEqual(['done', 'reply', 'edit', 'delete', 'close']);
    expect(menuActions({ role: 'developer', mine: false, done: true })).toEqual(['undone', 'reply', 'close']);
  });
  it('원장님: 완료 항목 없음. 남의 글 = 답글·닫기, 내 글 = 답글·고치기·지우기·닫기', () => {
    expect(menuActions({ role: 'teacher', mine: false, done: false })).toEqual(['reply', 'close']);
    expect(menuActions({ role: 'teacher', mine: true, done: true })).toEqual(['reply', 'edit', 'delete', 'close']);
  });
});

describe('답글 완료(31단계)', () => {
  it('완료 → doneAt, 완료 취소 → 비움', () => {
    const c = markCommentDone(cm(), NOW);
    expect(isCommentDone(c)).toBe(true);
    expect(isCommentDone(undoCommentDone(c))).toBe(false);
  });
  it('[안 고친 것만]: 완료 글은 숨기되, 안 고친 원장님 답글이 있으면 흐리게 남기고 그 답글만 보인다', () => {
    const done = req({ id: 'd', status: 'done', done: true });
    const items = chatItems(
      roster([done], [cm({ id: 'x', requestId: 'd', authorRole: 'teacher', body: '또 안돼요' }), cm({ id: 'y', requestId: 'd', authorRole: 'developer', body: '네' })]),
      true,
    );
    expect(items).toHaveLength(1);
    expect(items[0].dim).toBe(true);
    expect(items[0].replies.map((c) => c.id)).toEqual(['x']);
    expect(chatItems(roster([done], [cm({ id: 'x', requestId: 'd', authorRole: 'teacher', doneAt: '2026-12-03T00:00:00Z' })]), true)).toHaveLength(0);
  });
  it('복사: 같은 기준. 흐린 글은 [이미 고침] 표시', () => {
    const text = copyText(
      [req({ id: 'd', status: 'done', done: true, text: '끝난 글' })],
      [cm({ id: 'x', requestId: 'd', authorRole: 'teacher', body: '또 안돼요' })],
    );
    expect(text).toContain('[이미 고침] 끝난 글');
    expect(text).toContain('선생님: 또 안돼요');
  });
  it('원장님 초록 숫자: 개발자가 완료한 원장님 답글도 세고, 개발자 자기 글 완료는 안 센다', () => {
    const seen = '2026-12-10T00:00:00Z';
    const late = '2026-12-12T00:00:00Z';
    const r = roster(
      [req({ id: 'a', createdBy: 't', createdAt: '2026-12-01T00:00:00Z' }), req({ id: 'p', kind: 'proposal', status: 'done', done: true, doneAt: late })],
      [cm({ id: 'x', requestId: 'a', authorRole: 'teacher', doneAt: late, createdAt: '2026-12-02T00:00:00Z' })],
    );
    expect(teacherBadge(r, seen)).toBe(1);
  });
});
