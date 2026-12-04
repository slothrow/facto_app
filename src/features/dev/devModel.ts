// 앱개선(요청·제안·대화)의 계산. 화면·저장과 분리된 순수 함수.
// 상태 2개 + 확인: 진행 중(open) → 확인해 주세요(check) → 끝(done). 확인에서 답글을 달면 다시 진행 중.
import { format } from 'date-fns';
import { newId, type DevRequestCommentRow, type DevRequestRow, type RosterData } from '../../storage/rosterTypes.ts';

export const MAX_REQUEST_LENGTH = 2000;

export type DevRole = 'teacher' | 'developer';
export type DevStatus = 'open' | 'check' | 'done';

/** ISO 시각 → 이 기기 시간 기준 'YYYY-MM-DD' */
export const localDate = (iso: string) => format(new Date(iso), 'yyyy-MM-dd');

/** 'YYYY-MM-DD' → 'M/D' */
export const shortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

/** 예전 행(status·kind 없음)도 읽는다 */
export const statusOf = (r: DevRequestRow): DevStatus => r.status ?? (r.done ? 'done' : 'open');
export const kindOf = (r: DevRequestRow) => r.kind ?? 'request';

export const STATUS_TEXT: Record<DevStatus, string> = { open: '진행 중', check: '확인해 주세요', done: '끝' };

/** 화면 순서: 확인해 주세요(위) → 진행 중(쓴 순서). 끝난 것은 따로(완료한 순서 거꾸로) */
export function splitRequests(list: DevRequestRow[]): { active: DevRequestRow[]; done: DevRequestRow[] } {
  const done = list.filter((r) => statusOf(r) === 'done').sort((a, b) => (b.doneAt ?? b.createdAt).localeCompare(a.doneAt ?? a.createdAt));
  const rank = (r: DevRequestRow) => (statusOf(r) === 'check' ? 0 : 1);
  const active = list
    .filter((r) => statusOf(r) !== 'done')
    .sort((a, b) => rank(a) - rank(b) || a.sort - b.sort || a.createdAt.localeCompare(b.createdAt));
  return { active, done };
}

/** 새 글(맨 아래). 빈 글이면 null. 개발자가 올리면 "개발자 제안" */
export function makeRequest(list: DevRequestRow[], text: string, now: Date, userId: string | null, role: DevRole): DevRequestRow | null {
  const v = text.trim().slice(0, MAX_REQUEST_LENGTH);
  if (!v) return null;
  return {
    id: newId(),
    text: v,
    done: false,
    doneAt: null,
    sort: list.reduce((m, r) => Math.max(m, r.sort), 0) + 1,
    createdBy: userId,
    createdAt: now.toISOString(),
    kind: role === 'developer' ? 'proposal' : 'request',
    status: 'open',
  };
}

/** 글 고치기. 빈 글이거나 같은 글이면 null */
export function editText(r: DevRequestRow, text: string): DevRequestRow | null {
  const v = text.trim().slice(0, MAX_REQUEST_LENGTH);
  return v && v !== r.text ? { ...r, text: v } : null;
}

/**
 * 답글 달기 → 바뀔 요청과 새 답글.
 * - 개발자가 [반영했어요]를 켜면 요청은 "확인해 주세요"
 * - 확인해 주세요/끝인 요청에 [반영했어요] 없이 답글을 달면 다시 진행 중
 */
export function addComment(
  r: DevRequestRow,
  input: { body: string; role: DevRole; name: string | null; userId: string | null; marksDone?: boolean },
  now: Date,
): { request: DevRequestRow; comment: DevRequestCommentRow } | null {
  const body = input.body.trim().slice(0, MAX_REQUEST_LENGTH);
  if (!body) return null;
  const marks = input.role === 'developer' && Boolean(input.marksDone);
  const comment: DevRequestCommentRow = {
    id: newId(),
    requestId: r.id,
    body,
    marksDone: marks,
    createdBy: input.userId,
    authorRole: input.role,
    authorName: input.name,
    createdAt: now.toISOString(),
  };
  const next: DevStatus = marks ? 'check' : 'open';
  return { request: { ...r, status: next, done: false, doneAt: null }, comment };
}

/** 선생님이 [잘 돼요]를 눌러 끝낸다. "확인해 주세요"일 때만 */
export function confirmDone(r: DevRequestRow, now: Date): DevRequestRow | null {
  if (statusOf(r) !== 'check') return null;
  return { ...r, status: 'done', done: true, doneAt: now.toISOString() };
}

/** 대화(오래된 순) */
export const commentsOf = (comments: DevRequestCommentRow[], requestId: string) =>
  comments.filter((c) => c.requestId === requestId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

/**
 * 탭 빨간 숫자: 내가 봐야 할 요청 개수(요청 단위로 한 번만 센다). 읽음은 기기에 기억한 "마지막 본 시각".
 * - 선생님: "확인해 주세요" + 마지막 본 뒤 올라온 개발자 글·답글
 * - 개발자: 마지막 본 뒤 올라온 새 요청 + 선생님 답글
 * 끝난 요청은 세지 않는다.
 */
export function attentionIds(roster: Pick<RosterData, 'devRequests' | 'devRequestComments'>, role: DevRole, seen: string | null, userId: string | null = null): Set<string> {
  const ids = new Set<string>();
  const after = (iso: string) => !seen || iso > seen;
  const open = new Map(roster.devRequests.filter((r) => statusOf(r) !== 'done').map((r) => [r.id, r]));
  for (const r of open.values()) {
    const mine = userId !== null && r.createdBy === userId;
    if (role === 'teacher') {
      if (statusOf(r) === 'check') ids.add(r.id);
      else if (kindOf(r) === 'proposal' && !mine && after(r.createdAt)) ids.add(r.id);
    } else if (kindOf(r) === 'request' && !mine && after(r.createdAt)) ids.add(r.id);
  }
  for (const c of roster.devRequestComments) {
    if (!open.has(c.requestId) || c.authorRole === role) continue;
    if (c.createdBy && userId && c.createdBy === userId) continue;
    if (after(c.createdAt)) ids.add(c.requestId);
  }
  return ids;
}

export const devBadgeCount = (roster: Pick<RosterData, 'devRequests' | 'devRequestComments'>, role: DevRole, seen: string | null, userId: string | null = null) =>
  attentionIds(roster, role, seen, userId).size;

/** [진행 중 전체 복사](개발자 화면): 안 끝난 요청·제안을 목록으로. 확인 대기 중인 것도 포함 */
export function copyText(list: DevRequestRow[], comments: DevRequestCommentRow[] = []): string {
  return splitRequests(list)
    .active.map((r) => {
      const [first, ...rest] = r.text.split('\n').map((l) => l.trimEnd());
      const head = [`- ${kindOf(r) === 'proposal' ? '[제안] ' : ''}${first}`, ...rest.map((l) => `  ${l}`)].join('\n');
      const talk = commentsOf(comments, r.id).map((c) => `  · ${c.authorRole === 'developer' ? '개발자' : '선생님'}: ${c.body.replace(/\n/g, ' ')}`);
      return [`${head}(${shortDate(localDate(r.createdAt))})`, ...talk].join('\n');
    })
    .join('\n');
}
