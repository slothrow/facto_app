// 시간표를 눌렀을 때 바로 나오는 메뉴들(SPEC_harin 23장).
// QuickAddSheet: 빈 칸을 누르면 그 시간으로 종류를 골라 바로 만들기(학원은 목록이 바로 펼쳐진다).
// BlockMenuSheet: 블록을 누르면 상세 + 바로 편집(할 일 추가·시간 바꾸기·다른 요일에 복사·색·이름·삭제).
// WeekendItemSheet: 토·일 칸 항목 추가·고치기.
import { useState, type ReactNode } from 'react';
import { BottomSheet, Button, Field, inputClass } from '../../components/ui.tsx';
import { shortTime, toMinutes } from '../../engine/classTime.ts';
import { DEFAULT_TRAVEL, homeworkAppliesOn, INPUT_END, INPUT_START, KID_PALETTE, durationOf, findKidCategory, formatMinutes, itemsTotalMinutes, makeItem, type BlockLook } from '../../engine/harin/index.ts';
import { newId, type KidActivityRow, type KidBlockItemRow, type KidBlockRow, type KidCategoryRow, type KidHomeworkRow, type KidWeekendItemRow } from '../../storage/rosterTypes.ts';
import { EmojiField } from './KidFields.tsx';
import { WEEKDAY_LABEL, timeOptions } from './harinModel.ts';
import { MinutesField } from './HomeworkManage.tsx';
import { makeWeekendItem } from '../../engine/harin/index.ts';

const bigBtn = 'flex min-h-14 items-center justify-center gap-1.5 rounded-2xl border-2 border-rose-200 bg-white px-2 text-lg font-semibold text-stone-800 active:bg-rose-50';

// ---------------------------------------------------------------
// 숙제 고르기 목록(빈 칸 메뉴·블록 메뉴·주말 칸이 같이 쓴다)
// ---------------------------------------------------------------

export interface HomeworkPickProps {
  /** 사용 중인 숙제(정렬은 아래에서) */
  homeworks: KidHomeworkRow[];
  /** 지금 보는 날에 하는 숙제 id(맨 위, "이 날" 표시) */
  dueIds: Set<string>;
  /** 이미 골라 넣은 숙제 id */
  selectedIds: Set<string>;
  /** 이 날의 숙제 메모(작게) */
  memoOf: (hw: KidHomeworkRow) => string | null;
  /** 이 칸에 넣기/빼기 */
  onToggle: (hw: KidHomeworkRow) => void;
  /** 숙제 수정 메뉴로 */
  onEdit: (hw: KidHomeworkRow) => void;
  onNew: () => void;
  /** 하는 날이라 자동으로 들어가 있는 숙제(눌러도 넣기/빼기 없음) */
  lockedIds?: Set<string>;
  /** 잠긴 숙제 표시 글자(기본 "하는 날") */
  lockedLabel?: string;
}

export function HomeworkPicker({ homeworks, dueIds, selectedIds, memoOf, onToggle, onEdit, onNew, lockedIds, lockedLabel = '하는 날' }: HomeworkPickProps) {
  const list = [...homeworks].sort((a, b) => Number(dueIds.has(b.id)) - Number(dueIds.has(a.id)) || a.sort - b.sort);
  return (
    <div className="space-y-2 font-jua">
      {list.length === 0 && <p className="font-sans text-base text-stone-500">등록된 숙제가 없어요. 아래에서 새로 등록해 주세요.</p>}
      <ul className="space-y-1.5">
        {list.map((h) => {
          const on = selectedIds.has(h.id) || Boolean(lockedIds?.has(h.id));
          const locked = Boolean(lockedIds?.has(h.id));
          const memo = memoOf(h);
          return (
            <li key={h.id} className="flex items-stretch gap-1.5">
              <button
                type="button"
                aria-pressed={on}
                disabled={locked}
                onClick={() => onToggle(h)}
                className={`flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 px-2 text-left ${on ? 'border-rose-400 bg-rose-50' : 'border-stone-200 bg-white active:bg-rose-50'}`}
              >
                <span className="shrink-0 text-xl">{on ? '✅' : '⬜'}</span>
                <span className="min-w-0 flex-1 text-lg leading-tight">
                  {h.emoji} {h.name}
                  {memo && <span className="ml-1.5 font-sans text-sm text-sky-700">{memo}</span>}
                  {h.minutes ? <span className="ml-1.5 font-sans text-sm text-stone-500">{h.minutes}분</span> : null}
                </span>
                {locked ? (
                  <span className="shrink-0 rounded-full bg-sky-100 px-2 font-sans text-xs font-semibold text-sky-700">{lockedLabel}</span>
                ) : (
                  dueIds.has(h.id) && <span className="shrink-0 rounded-full bg-amber-100 px-2 font-sans text-xs font-semibold text-amber-700">이 날</span>
                )}
              </button>
              <button type="button" aria-label={`${h.name} 숙제 고치기`} onClick={() => onEdit(h)} className="w-12 shrink-0 rounded-2xl border-2 border-stone-200 bg-white text-xl active:bg-stone-100">
                ✏️
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={onNew} className="flex min-h-11 w-full items-center justify-center rounded-2xl border-2 border-dashed border-sky-300 text-base font-semibold text-sky-700 active:bg-sky-50">
        ＋ 새 숙제 등록
      </button>
    </div>
  );
}

// ---------------------------------------------------------------
// 빈 칸 → 바로 만들기
// ---------------------------------------------------------------

export interface QuickPick {
  /** 종류 이름(학교·숙제·식사…). 못 찾으면 종류 고르기부터 */
  categoryName?: string;
  title?: string;
}

export function QuickAddSheet({
  weekday,
  start,
  categories,
  activities,
  onPick,
  onPickActivity,
  onCreateActivity,
  homeworks,
  dueIds,
  memoOf,
  onCreateHomeworkBlock,
  onEditHomework,
  onNewHomework,
  onClose,
}: {
  weekday: number;
  start: string;
  categories: KidCategoryRow[];
  activities: KidActivityRow[];
  homeworks: KidHomeworkRow[];
  dueIds: Set<string>;
  memoOf: (hw: KidHomeworkRow) => string | null;
  /** 숙제를 골라 그 시간에 숙제 칸을 만든다(고른 숙제가 칸 안 할 일로 들어간다) */
  onCreateHomeworkBlock: (selected: KidHomeworkRow[]) => void;
  onEditHomework: (hw: KidHomeworkRow) => void;
  onNewHomework: () => void;
  /** 종류를 골랐다: 시작 시간이 채워진 새 일정 창으로 */
  onPick: (category: KidCategoryRow | null, title?: string) => void;
  /** 학원을 골랐다: 바로 그 시간에 만든다 */
  onPickActivity: (a: KidActivityRow) => void;
  onCreateActivity: (a: KidActivityRow) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'menu' | 'academy' | 'newAcademy' | 'homework'>('menu');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const has = (name: string) => Boolean(findKidCategory(categories, name));
  const pick = (name: string, title?: string) => onPick(findKidCategory(categories, name) ?? null, title);
  const sorted = [...activities].sort((a, b) => a.sort - b.sort);
  const [draft, setDraft] = useState<KidActivityRow>(() => ({
    id: newId(),
    name: '',
    emoji: '🎹',
    color: KID_PALETTE[activities.length % KID_PALETTE.length],
    place: null,
    memo: null,
    travelMinutes: DEFAULT_TRAVEL,
    isHome: false,
    sort: activities.reduce((m, a) => Math.max(m, a.sort), 0) + 1,
  }));
  const title = `${WEEKDAY_LABEL[weekday]} ${shortTime(start)}에 넣기`;

  if (step === 'homework') {
    const chosen = homeworks.filter((h) => picked.has(h.id));
    return (
      <BottomSheet title={`✏️ 숙제 고르기 · ${WEEKDAY_LABEL[weekday]} ${shortTime(start)}`} onClose={onClose}>
        <div className="space-y-3 font-sans">
          <HomeworkPicker
            homeworks={homeworks}
            dueIds={dueIds}
            selectedIds={picked}
            memoOf={memoOf}
            onToggle={(h) => setPicked((p) => (p.has(h.id) ? new Set([...p].filter((x) => x !== h.id)) : new Set([...p, h.id])))}
            onEdit={onEditHomework}
            onNew={onNewHomework}
          />
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setStep('menu')}>
              ← 뒤로
            </Button>
            <Button variant="primary" className="flex-[2] !bg-rose-500" onClick={() => onCreateHomeworkBlock(chosen)}>
              {chosen.length > 0 ? `고른 숙제 ${chosen.length}개 넣기` : '숙제 칸만 만들기'}
            </Button>
          </div>
        </div>
      </BottomSheet>
    );
  }

  if (step === 'academy') {
    return (
      <BottomSheet title={`🎓 학원 고르기 · ${WEEKDAY_LABEL[weekday]} ${shortTime(start)}`} onClose={onClose}>
        <div className="space-y-2 font-sans">
          {sorted.length === 0 && <p className="text-base text-stone-500">아직 등록한 학원이 없어요. 아래에서 새로 추가해 주세요.</p>}
          <ul className="space-y-2">
            {sorted.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => onPickActivity(a)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-stone-200 p-2 text-left active:bg-rose-50">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl" style={{ backgroundColor: a.color }}>
                    {a.emoji}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-jua text-lg">{a.name}</span>
                    <span className="block truncate text-sm text-stone-500">
                      {a.isHome ? '집 수업' : `이동 ${a.travelMinutes}분`}
                      {a.place ? ` · ${a.place}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button className="w-full" onClick={() => setStep('newAcademy')}>
            + 목록에 없는 새 학원 추가
          </Button>
          <Button className="w-full" onClick={() => setStep('menu')}>
            ← 뒤로
          </Button>
        </div>
      </BottomSheet>
    );
  }

  if (step === 'newAcademy') {
    return (
      <BottomSheet title="새 학원 추가" onClose={onClose}>
        <div className="space-y-3 font-sans">
          <Field label="이름">
            <input className={inputClass} value={draft.name} maxLength={30} placeholder="예: 피아노" autoFocus onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <EmojiField value={draft.emoji} onChange={(emoji) => setDraft({ ...draft, emoji })} />
          <Field label="장소(선택)">
            <input className={inputClass} value={draft.place ?? ''} maxLength={30} onChange={(e) => setDraft({ ...draft, place: e.target.value || null })} />
          </Field>
          <label className="flex min-h-11 items-center gap-3 rounded-xl bg-stone-50 px-3">
            <input type="checkbox" className="h-6 w-6 accent-rose-500" checked={draft.isHome} onChange={(e) => setDraft({ ...draft, isHome: e.target.checked })} />
            <span className="text-base">집에서 듣는 수업(이동 없음)</span>
          </label>
          {!draft.isHome && (
            <Field label="이동 시간(분)">
              <select className={inputClass} value={draft.travelMinutes} onChange={(e) => setDraft({ ...draft, travelMinutes: Number(e.target.value) })}>
                {[5, 10, 15, 20, 30, 40, 60].map((m) => (
                  <option key={m} value={m}>
                    {m}분
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setStep('academy')}>
              ← 뒤로
            </Button>
            <Button variant="primary" className="flex-1 !bg-rose-500 disabled:!bg-stone-300" disabled={!draft.name.trim()} onClick={() => onCreateActivity({ ...draft, name: draft.name.trim() })}>
              학원 만들고 넣기
            </Button>
          </div>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title={title} onClose={onClose}>
      <div className="space-y-3 font-jua">
        <div className="grid grid-cols-2 gap-2">
          {has('학교') && (
            <button type="button" className={bigBtn} onClick={() => pick('학교')}>
              🏫 학교
            </button>
          )}
          <button type="button" className={bigBtn} onClick={() => setStep('academy')}>
            🎓 학원 추가
          </button>
          {has('숙제') && (
            <button type="button" className={bigBtn} onClick={() => setStep('homework')}>
              ✏️ 숙제
            </button>
          )}
          {has('숙제') && (
            <button type="button" className={bigBtn} onClick={() => pick('숙제', '도서관/공부')}>
              📚 도서관/공부
            </button>
          )}
          {has('식사') && (
            <button type="button" className={bigBtn} onClick={() => pick('식사')}>
              🍚 식사
            </button>
          )}
          {has('휴식') && (
            <button type="button" className={bigBtn} onClick={() => pick('휴식')}>
              🧸 휴식
            </button>
          )}
          {has('기타') && (
            <button type="button" className={bigBtn} onClick={() => pick('기타')}>
              ⭐ 기타
            </button>
          )}
          <button type="button" className={bigBtn} onClick={() => onPick(null)}>
            ➕ 그 밖의 종류
          </button>
        </div>
        <p className="font-sans text-sm text-stone-500">종류를 누르면 {shortTime(start)} 시작으로 채워진 창이 열려요. 길이·이름은 거기서 바로 고칠 수 있어요.</p>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------
// 블록 → 상세 + 바로 편집
// ---------------------------------------------------------------

type Inline = null | 'item' | 'time';

export function BlockMenuSheet({
  block,
  look,
  items,
  doneItemIds,
  extra,
  homeworks,
  dueIds,
  memoOf,
  onToggleHomework,
  onEditHomework,
  onNewHomework,
  onCheckItem,
  autoHomework,
  onCheckHomework,
  onAddItem,
  onChangeTime,
  onCopy,
  onEdit,
  onDelete,
  onClose,
}: {
  block: KidBlockRow;
  look: BlockLook;
  items: KidBlockItemRow[];
  doneItemIds?: Set<string>;
  /** 사용 중인 숙제 */
  homeworks: KidHomeworkRow[];
  /** 이 요일에 하는 숙제 id */
  dueIds: Set<string>;
  memoOf: (hw: KidHomeworkRow) => string | null;
  /** 숙제를 이 일정의 할 일로 넣기/빼기 */
  onToggleHomework: (hw: KidHomeworkRow) => void;
  /** 숙제 수정 메뉴로 */
  onEditHomework: (hw: KidHomeworkRow) => void;
  onNewHomework: () => void;
  /** 연결된 할 일 체크(했어요) */
  onCheckItem: (item: KidBlockItemRow) => void;
  /** 숙제 화면의 "하는 날"에 따라 이 일정에 자동으로 붙은 숙제 */
  autoHomework: { homework: KidHomeworkRow; done: boolean }[];
  onCheckHomework: (hw: KidHomeworkRow) => void;
  /** 상세 아래에 붙일 것(숙제 블록이면 그날 숙제) */
  extra?: ReactNode;
  onAddItem: (item: KidBlockItemRow) => void;
  /** 시작·끝을 바꾼다. 놓을 수 없으면 이유를 돌려준다 */
  onChangeTime: (start: string, end: string) => string | null;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [inline, setInline] = useState<Inline>(null);
  const [text, setText] = useState('');
  const [minutes, setMinutes] = useState<number | null>(null);
  const [start, setStart] = useState(block.startTime);
  const [end, setEnd] = useState(block.endTime);
  const [error, setError] = useState<string | null>(null);
  const total = itemsTotalMinutes(items);
  const starts = timeOptions(INPUT_START, '22:50');
  const ends = timeOptions(INPUT_START, INPUT_END).filter((t) => toMinutes(t) > toMinutes(start));

  const add = () => {
    const it = makeItem(block.id, items, { title: text, minutes });
    if (!it) return;
    onAddItem(it);
    setText('');
    setMinutes(null);
  };

  return (
    <BottomSheet title={`${look.emoji} ${look.name}`} onClose={onClose}>
      <div className="space-y-3 font-sans">
        <dl className="space-y-1 rounded-2xl bg-stone-50 p-3 text-base">
          <Row label="시간">
            {WEEKDAY_LABEL[block.weekday]}요일 {shortTime(block.startTime)}~{shortTime(block.endTime)} ({durationOf(block)}분)
          </Row>
          {look.place && <Row label="장소">{look.place}</Row>}
          {block.memo && <Row label="메모">{block.memo}</Row>}
        </dl>
        {(items.length > 0 || autoHomework.length > 0) && (
          <div className="rounded-2xl bg-sky-50 p-3">
            <p className="mb-1 text-base font-semibold text-sky-800">
              ✏️ 여기서 할 일 {total > 0 && <span className="text-sm font-normal text-stone-600">· 합계 {formatMinutes(total)}</span>}
            </p>
            <ul className="space-y-1">
              {autoHomework.map(({ homework: h, done }) => (
                <li key={`auto-${h.id}`} className={`flex items-center gap-2 text-lg ${done ? 'text-stone-400 line-through' : ''}`}>
                  <button type="button" aria-label={done ? '체크 풀기' : '했어요 체크'} aria-pressed={done} onClick={() => onCheckHomework(h)} className="flex h-11 w-9 shrink-0 items-center justify-center text-xl">
                    {done ? '✅' : '⬜'}
                  </button>
                  <button type="button" onClick={() => onEditHomework(h)} className="min-h-11 min-w-0 flex-1 break-words text-left underline decoration-dotted underline-offset-4">
                    {h.emoji} {h.name}
                    {memoOf(h) && <span className="ml-1.5 text-sm text-sky-700 no-underline">{memoOf(h)}</span>}
                    <span className="ml-1.5 rounded-full bg-white px-1.5 text-xs text-sky-700 no-underline">자동</span>
                  </button>
                  {h.minutes ? <span className="shrink-0 text-sm text-stone-500">{h.minutes}분</span> : null}
                </li>
              ))}
              {items.map((i) => {
                const hw = i.homeworkId ? homeworks.find((h) => h.id === i.homeworkId) : undefined;
                const done = Boolean(doneItemIds?.has(i.id));
                return (
                  <li key={i.id} className={`flex items-center gap-2 text-lg ${done ? 'text-stone-400 line-through' : ''}`}>
                    {hw && (
                      <button type="button" aria-label={done ? '체크 풀기' : '했어요 체크'} aria-pressed={done} onClick={() => onCheckItem(i)} className="flex h-11 w-9 shrink-0 items-center justify-center text-xl">
                        {done ? '✅' : '⬜'}
                      </button>
                    )}
                    {hw ? (
                      <button type="button" onClick={() => onEditHomework(hw)} className="min-h-11 min-w-0 flex-1 break-words text-left underline decoration-dotted underline-offset-4">
                        {hw.emoji} {i.title}
                        {memoOf(hw) && <span className="ml-1.5 text-sm text-sky-700 no-underline">{memoOf(hw)}</span>}
                      </button>
                    ) : (
                      <span className="min-w-0 flex-1 break-words">· {i.title}</span>
                    )}
                    {i.minutes ? <span className="shrink-0 text-sm text-stone-500">{i.minutes}분</span> : null}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {extra}

        <div className="space-y-1.5 rounded-2xl border-2 border-sky-200 p-3">
          <p className="text-base font-semibold text-sky-800">✏️ 숙제 고르기 <span className="text-sm font-normal text-stone-500">· 눌러서 이 일정에 넣기/빼기, ✏️는 숙제 고치기</span></p>
          <HomeworkPicker
            homeworks={homeworks}
            dueIds={dueIds}
            selectedIds={new Set(items.map((i) => i.homeworkId).filter((x): x is string => Boolean(x)))}
            lockedIds={new Set(autoHomework.map((a) => a.homework.id))}
            lockedLabel="자동"
            memoOf={memoOf}
            onToggle={onToggleHomework}
            onEdit={onEditHomework}
            onNew={onNewHomework}
          />
        </div>

        {inline === 'item' && (
          <div className="space-y-2 rounded-2xl border-2 border-rose-200 p-3">
            <Field label="할 일 이름">
              <input className={inputClass} value={text} maxLength={60} autoFocus placeholder="예: 책 반납, 수학 문제집" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
            </Field>
            <MinutesField value={minutes} onChange={setMinutes} label="걸리는 시간(선택)" />
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => setInline(null)}>
                닫기
              </Button>
              <Button variant="primary" className="flex-1 !bg-rose-500 disabled:!bg-stone-300" disabled={!text.trim()} onClick={add}>
                추가
              </Button>
            </div>
          </div>
        )}

        {inline === 'time' && (
          <div className="space-y-2 rounded-2xl border-2 border-rose-200 p-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label="시작">
                <select
                  className={inputClass}
                  value={start}
                  onChange={(e) => {
                    const s = e.target.value;
                    const len = toMinutes(end) - toMinutes(start);
                    setStart(s);
                    const e2 = Math.min(toMinutes(INPUT_END), toMinutes(s) + len);
                    setEnd(`${String(Math.floor(e2 / 60)).padStart(2, '0')}:${String(e2 % 60).padStart(2, '0')}`);
                  }}
                >
                  {starts.map((t) => (
                    <option key={t} value={t}>
                      {shortTime(t)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="끝">
                <select className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)}>
                  {ends.map((t) => (
                    <option key={t} value={t}>
                      {shortTime(t)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-800">{error}</p>}
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => setInline(null)}>
                닫기
              </Button>
              <Button variant="primary" className="flex-1 !bg-rose-500" onClick={() => setError(onChangeTime(start, end))}>
                시간 바꾸기
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 font-jua">
          <button type="button" className={bigBtn} onClick={() => setInline(inline === 'item' ? null : 'item')}>
            ✏️ 할 일 추가
          </button>
          <button type="button" className={bigBtn} onClick={() => setInline(inline === 'time' ? null : 'time')}>
            ⏱ 시간 바꾸기
          </button>
          <button type="button" className={bigBtn} onClick={onCopy}>
            📋 다른 요일에 복사
          </button>
          <button type="button" className={bigBtn} onClick={onEdit}>
            🎨 색·이름
          </button>
        </div>
        <Button variant="danger" className="w-full" onClick={onDelete}>
          삭제
        </Button>
        <p className="text-sm text-stone-500">끌어서 옮기려면 일정을 길게 누르세요(PC는 마우스로 끌기).</p>
      </div>
    </BottomSheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-12 shrink-0 text-stone-500">{label}</dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

// ---------------------------------------------------------------
// 토·일 칸 항목
// ---------------------------------------------------------------

export function WeekendItemSheet({
  timetableId,
  item,
  existing,
  categories,
  homeworks,
  satDate,
  sunDate,
  memoOf,
  onSave,
  onDelete,
  onToggleHomework,
  onEditHomework,
  onNewHomework,
  onClose,
}: {
  timetableId: string;
  /** 고치는 항목(없으면 새로: 숙제 고르기 + 직접 적기) */
  item: KidWeekendItemRow | null;
  existing: KidWeekendItemRow[];
  categories: KidCategoryRow[];
  /** 사용 중인 숙제 */
  homeworks: KidHomeworkRow[];
  satDate: string;
  sunDate: string;
  memoOf: (hw: KidHomeworkRow, date: string) => string | null;
  onSave: (i: KidWeekendItemRow) => void;
  onDelete?: (i: KidWeekendItemRow) => void;
  /** 숙제를 그 요일 칸에 넣기/빼기 */
  onToggleHomework: (hw: KidHomeworkRow, day: 6 | 7) => void;
  onEditHomework: (hw: KidHomeworkRow) => void;
  onNewHomework: () => void;
  onClose: () => void;
}) {
  // 종류: 숙제·자체수업·체험학습·기타를 먼저, 그 밖의 종류(이동·학원 제외)도 고를 수 있다
  const usable = categories.filter((c) => !c.isTravel && !c.isActivity).sort((a, b) => a.sort - b.sort);
  const first = ['숙제', '자체수업', '체험학습', '기타'].map((n) => usable.find((c) => c.name === n)).filter((c): c is KidCategoryRow => Boolean(c));
  const ordered = [...first, ...usable.filter((c) => !first.includes(c))];
  const [day, setDay] = useState<6 | 7>(item?.day ?? 6);
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? (first.find((c) => c.name !== '숙제') ?? ordered[0])?.id ?? '');
  const [title, setTitle] = useState(item?.title ?? '');
  const [startTime, setStartTime] = useState(item?.startTime ?? '');
  const [minutes, setMinutes] = useState<number | null>(item?.minutes ?? null);
  const [memo, setMemo] = useState(item?.memo ?? '');
  const cat = categories.find((c) => c.id === categoryId);
  const canSave = title.trim().length > 0 && Boolean(cat);
  const starts = timeOptions('08:00', '22:50');
  const date = day === 6 ? satDate : sunDate;
  const linkedIds = new Set(existing.filter((i) => i.timetableId === timetableId && i.day === day && i.homeworkId).map((i) => i.homeworkId as string));
  const lockedIds = new Set(homeworks.filter((h) => !linkedIds.has(h.id) && homeworkAppliesOn(h, date)).map((h) => h.id));
  const dueIds = new Set(homeworks.filter((h) => homeworkAppliesOn(h, date)).map((h) => h.id));

  const save = () => {
    if (!cat) return;
    if (item) {
      onSave({ ...item, day, categoryId, title: title.trim().slice(0, 60), startTime: startTime || null, minutes, memo: memo.trim().slice(0, 200) || null });
      return;
    }
    const made = makeWeekendItem(existing, { timetableId, day, category: cat, title, startTime: startTime || null, minutes, memo });
    if (made) onSave(made);
  };

  const dayChips = (
    <div>
      <p className="mb-1 text-sm font-medium text-stone-600">요일</p>
      <div className="grid grid-cols-2 gap-2">
        {([6, 7] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={day === d}
            onClick={() => setDay(d)}
            className={`min-h-11 rounded-full border-2 text-lg font-semibold ${day === d ? 'border-rose-400 bg-rose-400 text-white' : 'border-stone-200 bg-white text-stone-600'}`}
          >
            {d === 6 ? '토요일' : '일요일'}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <BottomSheet title={item?.homeworkId ? '주말 숙제' : item ? '주말 항목 고치기' : '주말(토/일)에 넣기'} onClose={onClose}>
      <div className="space-y-4 font-sans">
        {dayChips}

        {!item && (
          <div className="space-y-1.5 rounded-2xl border-2 border-sky-200 p-3">
            <p className="text-base font-semibold text-sky-800">
              ✏️ 숙제 고르기 <span className="text-sm font-normal text-stone-500">· 눌러서 {day === 6 ? '토' : '일'}요일에 넣기/빼기</span>
            </p>
            <HomeworkPicker
              homeworks={homeworks}
              dueIds={dueIds}
              selectedIds={linkedIds}
              lockedIds={lockedIds}
              memoOf={(h) => memoOf(h, date)}
              onToggle={(h) => onToggleHomework(h, day)}
              onEdit={onEditHomework}
              onNew={onNewHomework}
            />
          </div>
        )}

        {!item?.homeworkId && (
          <div className="space-y-3 rounded-2xl border-2 border-rose-200 p-3">
            <p className="text-base font-semibold text-rose-700">{item ? '내용 고치기' : '✍️ 직접 적기'}</p>
            <div>
              <p className="mb-1 text-sm font-medium text-stone-600">종류</p>
              <div className="flex flex-wrap gap-2">
                {ordered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={c.id === categoryId}
                    onClick={() => setCategoryId(c.id)}
                    className={`min-h-11 rounded-full border-2 px-3 text-base ${c.id === categoryId ? 'border-rose-400 bg-rose-50 font-semibold text-rose-700' : 'border-stone-200 text-stone-700'}`}
                    style={c.id === categoryId ? undefined : { backgroundColor: `${c.color}55` }}
                  >
                    {c.emoji} {c.name}
                  </button>
                ))}
              </div>
            </div>
            <Field label="이름">
              <input className={inputClass} value={title} maxLength={60} autoFocus={!item} placeholder="예: 박물관 가기, 수학 복습" onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="시간(선택)">
              <select className={inputClass} value={startTime} onChange={(e) => setStartTime(e.target.value)}>
                <option value="">시간 없음</option>
                {starts.map((t) => (
                  <option key={t} value={t}>
                    {shortTime(t)}
                  </option>
                ))}
              </select>
            </Field>
            <MinutesField value={minutes} onChange={setMinutes} label="걸리는 시간(선택)" />
            <Field label="메모(선택)">
              <input className={inputClass} value={memo} maxLength={200} onChange={(e) => setMemo(e.target.value)} />
            </Field>
            <Button variant="primary" className="w-full !bg-rose-500 disabled:!bg-stone-300" disabled={!canSave} onClick={save}>
              {item ? '저장' : '넣기'}
            </Button>
          </div>
        )}

        {item && (
          <div className="flex gap-2">
            {item.homeworkId && (
              <Button className="flex-1" onClick={() => onEditHomework(homeworks.find((h) => h.id === item.homeworkId) ?? ({ id: item.homeworkId } as KidHomeworkRow))}>
                ✏️ 숙제 고치기
              </Button>
            )}
            {onDelete && (
              <Button variant="danger" className="flex-1" onClick={() => onDelete(item)}>
                {item.homeworkId ? '주말에서 빼기' : '삭제'}
              </Button>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
