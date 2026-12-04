import { describe, expect, it } from 'vitest';
import type { DevRequestCommentRow, DevRequestRow } from '../../storage/rosterTypes.ts';
import { addComment, attentionIds, confirmDone, copyText, devBadgeCount, makeRequest, splitRequests, statusOf } from './devModel.ts';

const NOW = new Date('2026-12-04T03:00:00Z');
const req = (p: Partial<DevRequestRow> = {}): DevRequestRow => ({ id: 'r1', text: '글', done: false, doneAt: null, sort: 1, createdBy: 'u1', createdAt: '2026-12-01T00:00:00Z', kind: 'request', status: 'open', ...p });
const cm = (p: Partial<DevRequestCommentRow> = {}): DevRequestCommentRow => ({ id: 'c1', requestId: 'r1', body: '답', marksDone: false, createdBy: 'u2', authorRole: 'developer', createdAt: '2026-12-02T00:00:00Z', ...p });

describe('앱개선 상태 전이', () => {
  it('새 글: 선생님은 요청, 개발자는 제안. 빈 글은 만들지 않는다', () => {
    expect(makeRequest([], '  ', NOW, 'u', 'teacher')).toBeNull();
    expect(makeRequest([], '고쳐 주세요', NOW, 'u', 'teacher')).toMatchObject({ kind: 'request', status: 'open' });
    expect(makeRequest([req()], '이렇게 하면?', NOW, 'd', 'developer')).toMatchObject({ kind: 'proposal', status: 'open', sort: 2 });
  });

  it('open → (개발자 [반영했어요] 답글) → check → (선생님 [잘 돼요]) → done', () => {
    const r = req();
    const a = addComment(r, { body: '고쳤어요', role: 'developer', name: null, userId: 'd', marksDone: true }, NOW)!;
    expect(a.request.status).toBe('check');
    expect(a.comment).toMatchObject({ marksDone: true, authorRole: 'developer', requestId: 'r1' });
    const done = confirmDone(a.request, NOW)!;
    expect(done).toMatchObject({ status: 'done', done: true });
    expect(done.doneAt).toBe(NOW.toISOString());
  });

  it('check에서 답글을 달면 다시 진행 중', () => {
    const check = req({ status: 'check' });
    const back = addComment(check, { body: '아직 안 돼요', role: 'teacher', name: '원장님', userId: 'u1' }, NOW)!;
    expect(back.request.status).toBe('open');
    expect(back.comment.authorName).toBe('원장님');
  });

  it('선생님이 [반영했어요]를 켜도 무시한다(개발자만 가능). open이 아니면 [잘 돼요]가 안 된다', () => {
    const t = addComment(req(), { body: 'x', role: 'teacher', name: null, userId: 'u', marksDone: true }, NOW)!;
    expect(t.request.status).toBe('open');
    expect(t.comment.marksDone).toBe(false);
    expect(confirmDone(req(), NOW)).toBeNull();
  });

  it('예전 행(status 없음)도 읽는다', () => {
    expect(statusOf(req({ status: undefined, done: true }))).toBe('done');
    expect(statusOf(req({ status: undefined }))).toBe('open');
  });

  it('목록: 확인해 주세요가 위, 끝난 것은 따로', () => {
    const { active, done } = splitRequests([req({ id: 'a', sort: 1 }), req({ id: 'b', sort: 2, status: 'check' }), req({ id: 'c', status: 'done', done: true, doneAt: '2026-12-03T00:00:00Z' })]);
    expect(active.map((r) => r.id)).toEqual(['b', 'a']);
    expect(done.map((r) => r.id)).toEqual(['c']);
  });
});

describe('탭 숫자', () => {
  const roster = (reqs: DevRequestRow[], comments: DevRequestCommentRow[] = []) => ({ devRequests: reqs, devRequestComments: comments });

  it('선생님: 확인해 주세요 + 본 뒤에 올라온 개발자 제안·답글', () => {
    const r = roster(
      [req({ id: 'a', status: 'check' }), req({ id: 'b', kind: 'proposal', createdBy: 'd', createdAt: '2026-12-03T00:00:00Z' }), req({ id: 'c' }), req({ id: 'd', status: 'done', done: true })],
      [cm({ requestId: 'c', createdAt: '2026-12-03T05:00:00Z' })],
    );
    expect(devBadgeCount(r, 'teacher', null, 'u1')).toBe(3);
    // 마지막 본 뒤에 올라온 것만: 확인해 주세요(a)는 계속 센다
    expect(devBadgeCount(r, 'teacher', '2026-12-03T06:00:00Z', 'u1')).toBe(1);
  });

  it('개발자: 새 요청 + 선생님 답글. 자기 글은 세지 않는다', () => {
    const r = roster(
      [req({ id: 'a', createdAt: '2026-12-03T00:00:00Z' }), req({ id: 'b', kind: 'proposal', createdBy: 'd' })],
      [cm({ id: 'x', requestId: 'b', authorRole: 'teacher', createdBy: 'u1', createdAt: '2026-12-03T01:00:00Z' }), cm({ id: 'y', requestId: 'b', authorRole: 'developer', createdBy: 'd' })],
    );
    expect([...attentionIds(r, 'developer', '2026-12-02T00:00:00Z', 'd')].sort()).toEqual(['a', 'b']);
    expect(devBadgeCount(r, 'developer', '2026-12-04T00:00:00Z', 'd')).toBe(0);
  });

  it('끝난 요청은 세지 않는다', () => {
    expect(devBadgeCount(roster([req({ status: 'done', done: true })], [cm()]), 'teacher', null)).toBe(0);
  });
});

describe('전체 복사', () => {
  it('진행 중인 것만, 제안 표시와 대화 포함', () => {
    const text = copyText([req({ id: 'a', text: '첫 줄\n둘째 줄' }), req({ id: 'p', kind: 'proposal', text: '제안', sort: 2 }), req({ id: 'z', status: 'done', done: true, text: '끝' })], [cm({ requestId: 'a', body: '답글' })]);
    expect(text).toContain('- 첫 줄\n  둘째 줄');
    expect(text).toContain('[제안] 제안');
    expect(text).toContain('개발자: 답글');
    expect(text).not.toContain('끝');
  });
});
