// 앱개선 = 카톡 대화방(PROMPTS_29 K4). 위에서 아래로 오래된 글부터, 맨 아래가 최신.
// 원장님 글은 왼쪽 흰 말풍선, 개발자 글·답글은 오른쪽 연한 남색. 맨 아래 입력칸 + [보내기].
// 글을 한 번 누르면 아래 메뉴 시트(완료·답글·고치기·지우기). 내 글을 길게 누르면 바로 고치기.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { useRoster } from '../../app/RosterContext.tsx';
import { BottomSheet, Button, ConfirmDialog } from '../../components/ui.tsx';
import { useLongPress } from '../../components/useLongPress.ts';
import type { DevRequestCommentRow, DevRequestRow } from '../../storage/rosterTypes.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import {
  MAX_REQUEST_LENGTH,
  chatItems,
  copyText,
  editText,
  isCommentDone,
  isDone,
  kindOf,
  localDate,
  makeComment,
  makeRequest,
  markCommentDone,
  markDone,
  menuActions,
  shortDate,
  stamp,
  undoCommentDone,
  undoDone,
  type MenuAction,
} from './devModel.ts';
import { markSeen, readOpenOnly, writeOpenOnly } from './devSeen.ts';
import { useMe } from './useMe.ts';

type Target = { kind: 'request'; row: DevRequestRow } | { kind: 'comment'; row: DevRequestCommentRow };

const isMine = (createdBy: string | null | undefined, userId: string | null) => !userId || !createdBy || createdBy === userId;

export function DevPage() {
  const { roster, mutate } = useRoster();
  const { showToast } = useAppData();
  const me = useMe();
  const userId = useAuth()?.userId ?? null;
  const isDev = me.role === 'developer';
  const [draft, setDraft] = useState('');
  const [openOnly, setOpenOnly] = useState(readOpenOnly);
  const [editing, setEditing] = useState<Target | null>(null);
  const [menu, setMenu] = useState<Target | null>(null);
  const [confirmDel, setConfirmDel] = useState<Target | null>(null);
  const [replyTo, setReplyTo] = useState<DevRequestRow | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // 화면을 열면 읽음으로 바꾼다(탭 숫자가 사라진다)
  useEffect(() => {
    markSeen();
    return () => markSeen();
  }, []);

  const items = useMemo(() => chatItems(roster, openOnly), [roster, openOnly]);
  const total = items.reduce((n, it) => n + 1 + it.replies.length, 0);

  // 열면 맨 아래로, 새 글이 생기거나 [안 고친 것만]을 바꾸면 다시 맨 아래로(글이 줄거나 늘어 어중간한 곳에 남지 않게)
  const first = useRef(true);
  const lastOpenOnly = useRef(openOnly);
  useLayoutEffect(() => {
    const filterChanged = lastOpenOnly.current !== openOnly;
    lastOpenOnly.current = openOnly;
    bottomRef.current?.scrollIntoView({ block: 'end', behavior: first.current || filterChanged ? 'auto' : 'smooth' });
    first.current = false;
  }, [total, openOnly]);
  // 위로 올라가 있으면 [↓ 맨 아래로]
  const [away, setAway] = useState(false);
  useEffect(() => {
    const on = () => setAway(document.documentElement.scrollHeight - (window.scrollY + window.innerHeight) > 240);
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [total]);
  // 입력칸 높이: 글에 맞춰 자란다(최대 6줄쯤)
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [draft]);

  const toggleOpenOnly = () => {
    const next = !openOnly;
    setOpenOnly(next);
    writeOpenOnly(next);
  };

  const send = () => {
    if (!draft.trim()) return;
    if (replyTo) {
      const c = makeComment(replyTo, { body: draft, role: me.role, name: me.name || null, userId }, new Date());
      if (!c) return;
      void mutate({ upsert: { devRequestComments: [c] } }, '');
      setReplyTo(null);
    } else {
      const r = makeRequest(roster.devRequests, draft, new Date(), userId, me.role);
      if (!r) return;
      void mutate({ upsert: { devRequests: [r] } }, '');
    }
    setDraft('');
  };

  const copy = async () => {
    const text = copyText(roster.devRequests, roster.devRequestComments);
    if (!text) return showToast('복사할 것이 없어요');
    try {
      await navigator.clipboard.writeText(text);
      showToast('안 고친 것을 복사했어요');
    } catch {
      showToast('복사하지 못했어요');
    }
  };

  const startReply = (r: DevRequestRow) => {
    setReplyTo(r);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  /** 메뉴 시트에서 고른 동작 */
  const runAction = (a: MenuAction, t: Target) => {
    setMenu(null);
    const now = new Date();
    const parent = t.kind === 'request' ? t.row : roster.devRequests.find((r) => r.id === t.row.requestId);
    if (a === 'done' || a === 'undone') {
      if (t.kind === 'request') void mutate({ upsert: { devRequests: [a === 'done' ? markDone(t.row, now) : undoDone(t.row)] } }, '');
      else void mutate({ upsert: { devRequestComments: [a === 'done' ? markCommentDone(t.row, now) : undoCommentDone(t.row)] } }, '');
    } else if (a === 'reply') {
      if (parent) startReply(parent);
    } else if (a === 'edit') setEditing(t);
    else if (a === 'delete') setConfirmDel(t);
  };
  const removeTarget = (t: Target) => {
    void mutate(t.kind === 'request' ? { remove: { devRequests: [t.row] } } : { remove: { devRequestComments: [t.row] } }, '');
    setConfirmDel(null);
  };

  return (
    <div>
      {/* 맨 위 고정 바: 글이 길어져도 항상 보인다 */}
      <div className="sticky top-0 z-20 -mx-3.5 mb-3 flex items-center gap-2 border-b border-line2 bg-bg/95 px-3.5 py-2 backdrop-blur">
        <h1 className="min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-[-0.4px]">앱개선</h1>
        <button
          type="button"
          role="switch"
          aria-checked={openOnly}
          onClick={toggleOpenOnly}
          className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[14px] font-bold ${openOnly ? 'border-pri bg-pri-soft text-pri' : 'border-line bg-surface text-ink2'}`}
        >
          <span aria-hidden className={`flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${openOnly ? 'border-pri bg-pri text-white' : 'border-[#B6BCC6]'}`}>
            {openOnly ? '✓' : ''}
          </span>
          안 고친 것만
        </button>
        {isDev && (
          <Button className="shrink-0 !px-3" aria-label="안 고친 것 복사" onClick={() => void copy()}>
            복사
          </Button>
        )}
      </div>

      {items.length === 0 && <p className="py-10 text-center text-[15px] text-ink2">{openOnly ? '안 고친 글이 없어요.' : '아직 글이 없어요. 아래에 적어 보내 주세요.'}</p>}
      <ul className="space-y-3">
        {items.map(({ request: r, replies, dim }) => (
          <li key={r.id}>
            <Message
              side={kindOf(r) === 'proposal' ? 'right' : 'left'}
              text={r.text}
              iso={r.createdAt}
              done={isDone(r)}
              doneAt={r.doneAt}
              dim={dim}
              mine={isMine(r.createdBy, userId)}
              onTap={() => setMenu({ kind: 'request', row: r })}
              onLong={() => setEditing({ kind: 'request', row: r })}
            />
            {replies.map((c) => (
              <div key={c.id} className="mt-1.5">
                <Message
                  small
                  side={c.authorRole === 'developer' ? 'right' : 'left'}
                  text={c.body}
                  iso={c.createdAt}
                  done={isCommentDone(c)}
                  doneAt={c.doneAt}
                  mine={isMine(c.createdBy, userId)}
                  onTap={() => setMenu({ kind: 'comment', row: c })}
                  onLong={() => setEditing({ kind: 'comment', row: c })}
                />
              </div>
            ))}
          </li>
        ))}
      </ul>
      <div ref={bottomRef} className="h-24" aria-hidden />

      {away && (
        <button
          type="button"
          onClick={() => bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })}
          className="fixed right-3.5 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] z-20 flex h-11 items-center gap-1 rounded-full bg-pri px-4 text-[14px] font-bold text-white shadow-[0_4px_14px_rgba(31,58,138,.3)]"
        >
          ↓ 맨 아래로
        </button>
      )}

      {/* 맨 아래 입력칸(하단 탭 바로 위) */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto max-w-[640px] px-3.5 py-2">
          {replyTo && (
            <div className="mb-1.5 flex items-center gap-2 text-[13px] text-ink2">
              <span className="min-w-0 flex-1 truncate">“{replyTo.text.split('\n')[0].slice(0, 20)}” 글에 답글</span>
              <button type="button" onClick={() => setReplyTo(null)} className="h-8 shrink-0 rounded-ctl px-2 font-bold hover:bg-hover">
                답글 그만두기
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={draft}
              rows={1}
              maxLength={MAX_REQUEST_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={replyTo ? '답글' : isDev ? '제안할 것' : '불편한 점·바라는 점'}
              aria-label={replyTo ? '답글' : '새 글'}
              className="min-h-11 flex-1 resize-none rounded-[20px] border border-line bg-surface px-4 py-2.5 text-[15px] leading-snug focus:border-pri focus:outline-none"
            />
            <Button variant="primary" className="h-11 shrink-0" onClick={send} disabled={!draft.trim()}>
              보내기
            </Button>
          </div>
        </div>
      </div>

      {menu && <ActionSheet target={menu} role={me.role} mine={isMine(menu.row.createdBy, userId)} onPick={(a) => runAction(a, menu)} onClose={() => setMenu(null)} />}
      {editing && <EditSheet target={editing} onClose={() => setEditing(null)} />}
      {confirmDel && (
        <ConfirmDialog
          title="지울까요?"
          body={confirmDel.kind === 'request' && roster.devRequestComments.some((c) => c.requestId === confirmDel.row.id) ? '이 글에 달린 답글도 같이 지워져요.' : undefined}
          confirmLabel="지우기"
          danger
          onCancel={() => setConfirmDel(null)}
          onConfirm={() => removeTarget(confirmDel)}
        />
      )}
    </div>
  );
}

/** 말풍선 하나. 누르면 메뉴 시트(onTap), 길게 누르면 내 글은 고치기(onLong), 남의 글은 누른 것과 같다 */
function Message({
  side,
  text,
  iso,
  done,
  doneAt,
  dim,
  mine,
  small,
  onTap,
  onLong,
}: {
  side: 'left' | 'right';
  text: string;
  iso: string;
  done?: boolean;
  doneAt?: string | null;
  dim?: boolean;
  mine: boolean;
  small?: boolean;
  onTap: () => void;
  onLong: () => void;
}) {
  const press = useLongPress(() => (mine ? onLong() : onTap()));
  const right = side === 'right';
  return (
    <div className={`flex flex-col ${right ? 'items-end' : 'items-start'} ${small ? (right ? 'pr-0 pl-8' : 'pl-5') : ''} ${dim ? 'opacity-60' : ''}`}>
      <button
        type="button"
        onClick={onTap}
        className={`max-w-[85%] select-none rounded-[16px] px-3.5 py-2.5 text-left leading-snug [-webkit-touch-callout:none] ${small ? 'text-[14px]' : 'text-[15px]'} ${
          right ? 'rounded-br-[4px] bg-[#E8EDFA]' : 'rounded-bl-[4px] border border-line bg-surface'
        } ${done ? 'text-[#6B7280] line-through' : 'text-ink'}`}
        {...press}
      >
        <span className="block whitespace-pre-wrap break-words">{text}</span>
      </button>
      <div className="mt-0.5 flex items-center gap-2 px-1 text-[11.5px] text-[#6B7280]">
        <span>{stamp(iso)}</span>
        {done && <span className="font-bold text-[#15803D]">✓ {shortDate(localDate(doneAt ?? iso))} 고침</span>}
      </div>
    </div>
  );
}

// 메뉴 시트 아이콘(선 아이콘 20px)
const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const ICON: Record<MenuAction, string> = {
  done: 'M5 12.5l4.5 4.5L19 7.5',
  undone: 'M9 14l-4-4 4-4M5 10h9a5 5 0 010 10h-3',
  reply: 'M9 8L4 13l5 5M4 13h9a7 7 0 017 7',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4',
  delete: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5',
  close: 'M6 6l12 12M18 6L6 18',
};
const LABEL: Record<MenuAction, string> = { done: '완료', undone: '완료 취소', reply: '답글', edit: '고치기', delete: '지우기', close: '닫기' };

/** 한 번 누르면 아래에서 올라오는 메뉴(31단계). 맨 위에 누른 글 미리보기 */
function ActionSheet({ target, role, mine, onPick, onClose }: { target: Target; role: 'teacher' | 'developer'; mine: boolean; onPick: (a: MenuAction) => void; onClose: () => void }) {
  const row = target.row;
  const text = target.kind === 'request' ? target.row.text : target.row.body;
  const done = target.kind === 'request' ? isDone(target.row) : isCommentDone(target.row);
  const who = target.kind === 'request' ? (kindOf(target.row) === 'proposal' ? '개발자' : '원장님') : target.row.authorRole === 'developer' ? '개발자' : '원장님';
  const actions = menuActions({ role, mine, done });
  return (
    <BottomSheet
      onClose={onClose}
      title={
        <div className="min-w-0 basis-full">
          <p className="truncate text-[12.5px] font-bold text-ink2">
            {who} · {stamp(row.createdAt)}
            {target.kind === 'comment' ? ' · 답글' : ''}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug font-normal break-words text-ink2">{text}</p>
        </div>
      }
    >
      <ul className="-mx-1 divide-y divide-line2" role="menu">
        {actions.map((a) => (
          <li key={a}>
            <button
              type="button"
              role="menuitem"
              onClick={() => (a === 'close' ? onClose() : onPick(a))}
              className={`flex h-[52px] w-full items-center gap-3 px-2 text-left text-[16px] font-bold hover:bg-hover ${a === 'delete' ? 'text-danger' : a === 'done' ? 'text-[#15803D]' : 'text-ink'}`}
            >
              <Ico d={ICON[a]} />
              {LABEL[a]}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}

function EditSheet({ target, onClose }: { target: Target; onClose: () => void }) {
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
    <BottomSheet title="고치기" onClose={onClose}>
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
