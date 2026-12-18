// 앱개선(대화방)의 계산. 화면·저장과 분리된 순수 함수.
// PROMPTS_29 K4: 원장님 글 = 요청 한 건(open), 개발자가 [완료]하면 done. 예전 'check'(확인 부탁)는 그냥 안 고친 글(open)로 본다.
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
export const statusOf = (r: DevRequestRow): DevStatus => (r.status === 'done' || (r.status === undefined && r.done) ? 'done' : 'open');
export const isDone = (r: DevRequestRow) => statusOf(r) === 'done';
export const kindOf = (r: DevRequestRow) => r.kind ?? 'request';


/** ISO → "12/18 9:23"(이 기기 시간) */
export const stamp = (iso: string) => `${shortDate(localDate(iso))} ${format(new Date(iso), 'H:mm')}`;

/** 새 글(맨 아래). 빈 글이면 null. 개발자가 쓰면 "제안", 원장님이 쓰면 "요청" */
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

/** 답글. 빈 글이면 null. 글의 상태는 바뀌지 않는다 */
export function makeComment(r: DevRequestRow, input: { body: string; role: DevRole; name: string | null; userId: string | null }, now: Date): DevRequestCommentRow | null {
  const body = input.body.trim().slice(0, MAX_REQUEST_LENGTH);
  if (!body) return null;
  return { id: newId(), requestId: r.id, body, marksDone: false, createdBy: input.userId, authorRole: input.role, authorName: input.name, createdAt: now.toISOString() };
}

/** [완료]: 고쳤다고 표시(개발자만 화면에서 누른다) */
export const markDone = (r: DevRequestRow, now: Date): DevRequestRow => ({ ...r, status: 'done', done: true, doneAt: now.toISOString() });
/** [완료 취소] */
export const undoDone = (r: DevRequestRow): DevRequestRow => ({ ...r, status: 'open', done: false, doneAt: null });

/** 대화(오래된 순) */
export const commentsOf = (comments: DevRequestCommentRow[], requestId: string) =>
  comments.filter((c) => c.requestId === requestId).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

export interface ChatItem {
  request: DevRequestRow;
  replies: DevRequestCommentRow[];
}

/** 대화방 순서: 오래된 글이 위, 맨 아래가 최신. 글 바로 아래에 그 글의 답글. onlyOpen이면 고친(완료) 글은 숨김 */
export function chatItems(roster: Pick<RosterData, 'devRequests' | 'devRequestComments'>, onlyOpen: boolean): ChatItem[] {
  return roster.devRequests
    .filter((r) => !onlyOpen || !isDone(r))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.sort - b.sort)
    .map((request) => ({ request, replies: commentsOf(roster.devRequestComments, request.id) }));
}

type Seen = string | null;
/** 시각 비교는 문자열이 아니라 시간값으로("Z"·"+09:00"·"+00:00" 표기가 섞여도 맞게) */
const isAfter = (iso: string, seen: string) => Date.parse(iso) > Date.parse(seen);
type DevData = Pick<RosterData, 'devRequests' | 'devRequestComments'>;

/**
 * 개발자 폰 빨간 숫자: 마지막으로 앱개선 화면을 본 뒤 원장님이 새로 쓴 글 + 원장님 답글 수.
 * 한 번도 본 적 없는 기기는 안 고친 원장님 글과 그 답글을 센다.
 */
export function developerBadge(roster: DevData, seen: Seen): number {
  const open = new Set(roster.devRequests.filter((r) => !isDone(r)).map((r) => r.id));
  const after = (iso: string) => (seen ? isAfter(iso, seen) : true);
  const posts = roster.devRequests.filter((r) => kindOf(r) === 'request' && after(r.createdAt) && (seen !== null || !isDone(r))).length;
  const replies = roster.devRequestComments.filter((c) => c.authorRole === 'teacher' && after(c.createdAt) && (seen !== null || open.has(c.requestId))).length;
  return posts + replies;
}

/**
 * 원장님 폰 초록 숫자: 마지막으로 본 뒤 개발자가 [완료]한 글 수 + 개발자 답글 수.
 * 한 번도 본 적 없는 기기는 0(옛 기록이 한꺼번에 숫자로 뜨지 않게).
 */
export function teacherBadge(roster: DevData, seen: Seen): number {
  if (!seen) return 0;
  // 개발자 자신의 제안을 완료한 것은 원장님이 기다린 일이 아니라서 안 센다
  const done = roster.devRequests.filter((r) => kindOf(r) === 'request' && isDone(r) && r.doneAt && isAfter(r.doneAt, seen)).length;
  const replies = roster.devRequestComments.filter((c) => c.authorRole === 'developer' && isAfter(c.createdAt, seen)).length;
  return done + replies;
}

export const devBadgeCount = (roster: DevData, role: DevRole, seen: Seen): number => (role === 'developer' ? developerBadge(roster, seen) : teacherBadge(roster, seen));

/** [안 고친 것 복사](개발자): 완료 안 된 위쪽 글(원장님 요청 + 개발자 제안) + 그 답글을 목록 글로 */
export function copyText(list: DevRequestRow[], comments: DevRequestCommentRow[] = []): string {
  return list
    .filter((r) => !isDone(r))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.sort - b.sort)
    .map((r) => {
      const [first, ...rest] = r.text.split('\n').map((l) => l.trimEnd());
      const head = [`- ${kindOf(r) === 'proposal' ? '[제안] ' : ''}${first}`, ...rest.map((l) => `  ${l}`)].join('\n');
      const talk = commentsOf(comments, r.id).map((c) => `  · ${c.authorRole === 'developer' ? '개발자' : '선생님'}: ${c.body.replace(/\n/g, ' ')}`);
      return [`${head}(${shortDate(localDate(r.createdAt))})`, ...talk].join('\n');
    })
    .join('\n');
}
