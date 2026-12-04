// 앱개선 탭(시안 academy_redesign_v2 4장): 위 한 줄 입력 + [올리기], 카드 = 글 + 대화(말풍선) + 답글 칸.
// 개발자가 [반영했어요]를 켜고 답글 → "확인해 주세요" → 선생님이 [잘 돼요] → 끝. 쓴 사람은 길게 눌러 고치기·지우기.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { useRoster } from '../../app/RosterContext.tsx';
import { ChevronRight, ThumbIcon } from '../../components/icons.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { BottomSheet, Button, ConfirmDialog } from '../../components/ui.tsx';
import { useLongPress } from '../../components/useLongPress.ts';
import type { DevRequestCommentRow, DevRequestRow } from '../../storage/rosterTypes.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import { MAX_REQUEST_LENGTH, STATUS_TEXT, addComment, commentsOf, confirmDone, copyText, editText, kindOf, localDate, makeRequest, shortDate, splitRequests, statusOf } from './devModel.ts';
import { markSeen, readSeen } from './devSeen.ts';
import { useMe } from './useMe.ts';

const DOT: Record<string, string> = { open: 'bg-[#F59E0B]', check: 'bg-ok', done: 'bg-ink3' };
const STATUS_INK: Record<string, string> = { open: 'text-[#92400E]', check: 'text-ok', done: 'text-ink2' };

export function DevPage() {
  const { roster, mutate } = useRoster();
  const { showToast } = useAppData();
  const me = useMe();
  const userId = useAuth()?.userId ?? null;
  const [draft, setDraft] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<{ kind: 'request'; row: DevRequestRow } | { kind: 'comment'; row: DevRequestCommentRow } | null>(null);
  // 화면을 연 시각 이전에 본 시각(새 글 표시용). 열면 읽음으로 바꾼다
  const [seenBefore] = useState(readSeen);
  useEffect(() => {
    markSeen();
    return () => markSeen();
  }, []);

  const { active, done } = useMemo(() => splitRequests(roster.devRequests), [roster.devRequests]);
  const isDev = me.role === 'developer';
  const save = (r: DevRequestRow) => void mutate({ upsert: { devRequests: [r] } }, '');

  const add = () => {
    const r = makeRequest(roster.devRequests, draft, new Date(), userId, me.role);
    if (!r) return;
    save(r);
    setDraft('');
  };

  const copy = async () => {
    const text = copyText(roster.devRequests, roster.devRequestComments);
    if (!text) return showToast('복사할 것이 없어요');
    try {
      await navigator.clipboard.writeText(text);
      showToast(`진행 중 ${active.length}개를 복사했어요`);
    } catch {
      showToast('복사하지 못했어요');
    }
  };

  return (
    <div>
      <PageHeader title="앱개선" />
      <div className="mb-3 flex items-start gap-2">
        <textarea
          value={draft}
          rows={1}
          maxLength={MAX_REQUEST_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={isDev ? '제안할 것' : '불편한 점·바라는 점'}
          aria-label={isDev ? '새 제안' : '새 요청'}
          className="min-h-11 flex-1 resize-none rounded-ctl border border-line bg-surface px-3 py-2.5 text-[15px] leading-snug focus:border-pri focus:outline-none"
        />
        <Button variant="primary" className="shrink-0" onClick={add} disabled={!draft.trim()}>
          올리기
        </Button>
      </div>

      {active.length === 0 && <p className="py-6 text-center text-[15px] text-ink2">진행 중인 것이 없어요.</p>}
      <ul className="space-y-2.5">
        {active.map((r) => (
          <RequestCard key={r.id} r={r} comments={commentsOf(roster.devRequestComments, r.id)} me={me} userId={userId} seenBefore={seenBefore} onEdit={setEditing} />
        ))}
      </ul>

      {done.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="flex min-h-11 w-full items-center justify-between rounded-box border border-line bg-surface px-4 text-[14px] font-bold text-ink2">
            <span>끝난 것 {done.length}개</span>
            <ChevronRight className={`h-[18px] w-[18px] transition-transform ${showDone ? 'rotate-90' : ''}`} />
          </button>
          {showDone && (
            <ul className="mt-2 space-y-2.5">
              {done.map((r) => (
                <RequestCard key={r.id} r={r} comments={commentsOf(roster.devRequestComments, r.id)} me={me} userId={userId} seenBefore={seenBefore} onEdit={setEditing} />
              ))}
            </ul>
          )}
        </div>
      )}

      {isDev && active.length > 0 && (
        <Button className="mt-4 w-full" onClick={() => void copy()}>
          진행 중 전체 복사
        </Button>
      )}

      {editing && <EditSheet target={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

const isMine = (createdBy: string | null | undefined, userId: string | null) => !userId || !createdBy || createdBy === userId;

function RequestCard({
  r,
  comments,
  me,
  userId,
  seenBefore,
  onEdit,
}: {
  r: DevRequestRow;
  comments: DevRequestCommentRow[];
  me: { name: string; role: 'teacher' | 'developer' };
  userId: string | null;
  seenBefore: string | null;
  onEdit: (t: { kind: 'request'; row: DevRequestRow } | { kind: 'comment'; row: DevRequestCommentRow }) => void;
}) {
  const { mutate } = useRoster();
  const [reply, setReply] = useState('');
  const [marks, setMarks] = useState(false);
  const status = statusOf(r);
  const proposal = kindOf(r) === 'proposal';
  const mine = isMine(r.createdBy, userId);
  const press = useLongPress(() => mine && onEdit({ kind: 'request', row: r }));
  const unread = (iso: string) => !!seenBefore && iso > seenBefore;
  const who = proposal ? '개발자' : mine && me.role === 'teacher' && me.name ? me.name : '선생님';

  const send = () => {
    const res = addComment(r, { body: reply, role: me.role, name: me.name || null, userId, marksDone: marks }, new Date());
    if (!res) return;
    void mutate({ upsert: { devRequests: [res.request], devRequestComments: [res.comment] } }, '');
    setReply('');
    setMarks(false);
  };

  return (
    <li className={`rounded-box border bg-surface p-3.5 ${proposal ? 'border-dev-edge' : 'border-line'}`}>
      <div className="mb-1.5 flex items-center gap-2 text-[13px]">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${proposal && status === 'open' ? 'bg-dev' : DOT[status]}`} aria-hidden />
        <b className={`font-extrabold ${proposal && status === 'open' ? 'text-dev-ink' : STATUS_INK[status]}`}>{proposal && status === 'open' ? '개발자 제안' : STATUS_TEXT[status]}</b>
        {unread(r.createdAt) && !mine && <b className="font-extrabold text-danger">새 글</b>}
        <span className="ml-auto text-ink2">
          {who} · {shortDate(localDate(r.createdAt))}
        </span>
      </div>
      <p className="select-none whitespace-pre-wrap text-[15px] leading-snug [-webkit-touch-callout:none]" {...press}>
        {r.text}
      </p>

      {comments.length > 0 && (
        <div className="mt-2.5 space-y-1.5">
          {comments.map((c) => (
            <Bubble key={c.id} c={c} mine={isMine(c.createdBy, userId)} fresh={unread(c.createdAt) && c.authorRole !== me.role} onEdit={onEdit} />
          ))}
        </div>
      )}

      {status !== 'done' && (
        <div className="mt-2.5 border-t border-line2 pt-2.5">
          {status === 'check' && me.role === 'teacher' && (
            <Button variant="primary" className="mb-2 flex w-full items-center justify-center gap-1.5" onClick={() => void mutate({ upsert: { devRequests: [confirmDone(r, new Date())!] } }, '')}>
              <ThumbIcon className="h-[18px] w-[18px]" />
              잘 돼요
            </Button>
          )}
          <div className="flex items-start gap-2">
            <textarea
              value={reply}
              rows={1}
              maxLength={MAX_REQUEST_LENGTH}
              onChange={(e) => setReply(e.target.value)}
              placeholder="답글"
              aria-label="답글"
              className="min-h-11 flex-1 resize-none rounded-ctl border border-line bg-bg px-3 py-2.5 text-[15px] leading-snug focus:border-pri focus:outline-none"
            />
            <Button className="shrink-0" onClick={send} disabled={!reply.trim()}>
              보내기
            </Button>
          </div>
          {me.role === 'developer' && (
            <label className="mt-1 flex min-h-11 items-center gap-2 text-[14px] font-bold text-ink2">
              <input type="checkbox" className="h-5 w-5 accent-pri" checked={marks} onChange={(e) => setMarks(e.target.checked)} />
              반영했어요
            </label>
          )}
        </div>
      )}
    </li>
  );
}

function Bubble({ c, mine, fresh, onEdit }: { c: DevRequestCommentRow; mine: boolean; fresh: boolean; onEdit: (t: { kind: 'comment'; row: DevRequestCommentRow }) => void }) {
  const press = useLongPress(() => mine && onEdit({ kind: 'comment', row: c }));
  const dev = c.authorRole === 'developer';
  return (
    <div className={`flex ${dev ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-box px-3 py-2 text-[15px] leading-snug ${dev ? 'bg-dev-soft' : 'bg-seg'}`} {...press}>
        <small className={`mb-0.5 block text-[12px] font-extrabold ${dev ? 'text-dev-ink' : 'text-ink2'}`}>
          {c.authorName || (dev ? '개발자' : '선생님')}
          {c.marksDone ? ' · 반영했어요' : ''}
          {fresh && <span className="ml-1 text-danger">새 글</span>}
        </small>
        <span className="block select-none whitespace-pre-wrap [-webkit-touch-callout:none]">{c.body}</span>
      </div>
    </div>
  );
}

function EditSheet({ target, onClose }: { target: { kind: 'request'; row: DevRequestRow } | { kind: 'comment'; row: DevRequestCommentRow }; onClose: () => void }) {
  const { mutate } = useRoster();
  const [text, setText] = useState(target.kind === 'request' ? target.row.text : target.row.body);
  const [del, setDel] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const save = () => {
    const v = text.trim().slice(0, MAX_REQUEST_LENGTH);
    if (!v) return;
    if (target.kind === 'request') {
      const next = editText(target.row, v);
      if (next) void mutate({ upsert: { devRequests: [next] } }, '');
    } else if (v !== target.row.body) void mutate({ upsert: { devRequestComments: [{ ...target.row, body: v }] } }, '');
    onClose();
  };
  const remove = () => {
    void mutate(target.kind === 'request' ? { remove: { devRequests: [target.row] } } : { remove: { devRequestComments: [target.row] } }, '');
    onClose();
  };

  return (
    <BottomSheet title={target.kind === 'request' ? '글 고치기' : '답글 고치기'} onClose={onClose}>
      <textarea
        ref={ref}
        value={text}
        rows={4}
        maxLength={MAX_REQUEST_LENGTH}
        onChange={(e) => setText(e.target.value)}
        aria-label="내용"
        className="mb-3 w-full resize-none rounded-ctl border border-line bg-surface px-3 py-2.5 text-[15px] leading-snug focus:border-pri focus:outline-none"
      />
      <div className="flex gap-2">
        <Button className="!text-danger" onClick={() => setDel(true)}>
          지우기
        </Button>
        <Button variant="primary" className="flex-1" onClick={save} disabled={!text.trim()}>
          저장
        </Button>
      </div>
      {del && <ConfirmDialog title="지울까요?" confirmLabel="지우기" danger onCancel={() => setDel(false)} onConfirm={remove} />}
    </BottomSheet>
  );
}
