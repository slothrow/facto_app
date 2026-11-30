// 시간표를 눌렀을 때 바로 나오는 메뉴들(SPEC_harin 23장).
// QuickAddSheet: 빈 칸을 누르면 그 시간으로 종류를 골라 바로 만들기(학원은 목록이 바로 펼쳐진다).
// BlockMenuSheet: 블록을 누르면 상세 + 바로 편집(할 일 추가·시간 바꾸기·다른 요일에 복사·색·이름·삭제).
// WeekendItemSheet: 토·일 칸 항목 추가·고치기.
import { useState, type ReactNode } from 'react';
import { BottomSheet, Button, Field, inputClass } from '../../components/ui.tsx';
import { shortTime, toMinutes } from '../../engine/classTime.ts';
import { DEFAULT_TRAVEL, INPUT_END, INPUT_START, KID_PALETTE, durationOf, findKidCategory, formatMinutes, itemsTotalMinutes, makeItem, type BlockLook } from '../../engine/harin/index.ts';
import { newId, type KidActivityRow, type KidBlockItemRow, type KidBlockRow, type KidCategoryRow, type KidWeekendItemRow } from '../../storage/rosterTypes.ts';
import { EmojiField } from './KidFields.tsx';
import { WEEKDAY_LABEL, timeOptions } from './harinModel.ts';
import { MinutesField } from './HomeworkManage.tsx';
import { makeWeekendItem } from '../../engine/harin/index.ts';

const bigBtn = 'flex min-h-14 items-center justify-center gap-1.5 rounded-2xl border-2 border-rose-200 bg-white px-2 text-lg font-semibold text-stone-800 active:bg-rose-50';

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
  onClose,
}: {
  weekday: number;
  start: string;
  categories: KidCategoryRow[];
  activities: KidActivityRow[];
  /** 종류를 골랐다: 시작 시간이 채워진 새 일정 창으로 */
  onPick: (category: KidCategoryRow | null, title?: string) => void;
  /** 학원을 골랐다: 바로 그 시간에 만든다 */
  onPickActivity: (a: KidActivityRow) => void;
  onCreateActivity: (a: KidActivityRow) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'menu' | 'academy' | 'newAcademy'>('menu');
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
            <button type="button" className={bigBtn} onClick={() => pick('숙제')}>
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
        {items.length > 0 && (
          <div className="rounded-2xl bg-sky-50 p-3">
            <p className="mb-1 text-base font-semibold text-sky-800">
              ✏️ 여기서 할 일 {total > 0 && <span className="text-sm font-normal text-stone-600">· 합계 {formatMinutes(total)}</span>}
            </p>
            <ul className="space-y-1">
              {items.map((i) => (
                <li key={i.id} className={`flex items-baseline gap-2 text-lg ${doneItemIds?.has(i.id) ? 'text-stone-400 line-through' : ''}`}>
                  <span className="min-w-0 flex-1 break-words">· {i.title}</span>
                  {i.minutes ? <span className="shrink-0 text-sm text-stone-500">{i.minutes}분</span> : null}
                </li>
              ))}
            </ul>
          </div>
        )}
        {extra}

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
  day,
  item,
  existing,
  categories,
  onSave,
  onDelete,
  onClose,
}: {
  timetableId: string;
  day: 6 | 7;
  /** 고치는 항목(없으면 새로) */
  item: KidWeekendItemRow | null;
  existing: KidWeekendItemRow[];
  categories: KidCategoryRow[];
  onSave: (i: KidWeekendItemRow) => void;
  onDelete?: (i: KidWeekendItemRow) => void;
  onClose: () => void;
}) {
  // 종류: 숙제·자체수업·체험학습·기타를 먼저, 그 밖의 종류(이동·학원 제외)도 고를 수 있다
  const usable = categories.filter((c) => !c.isTravel && !c.isActivity).sort((a, b) => a.sort - b.sort);
  const first = ['숙제', '자체수업', '체험학습', '기타'].map((n) => usable.find((c) => c.name === n)).filter((c): c is KidCategoryRow => Boolean(c));
  const ordered = [...first, ...usable.filter((c) => !first.includes(c))];
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? ordered[0]?.id ?? '');
  const [title, setTitle] = useState(item?.title ?? '');
  const [startTime, setStartTime] = useState(item?.startTime ?? '');
  const [minutes, setMinutes] = useState<number | null>(item?.minutes ?? null);
  const [memo, setMemo] = useState(item?.memo ?? '');
  const cat = categories.find((c) => c.id === categoryId);
  const canSave = title.trim().length > 0 && Boolean(cat);
  const starts = timeOptions('08:00', '22:50');

  const save = () => {
    if (!cat) return;
    if (item) {
      onSave({ ...item, categoryId, title: title.trim().slice(0, 60), startTime: startTime || null, minutes, memo: memo.trim().slice(0, 200) || null });
      return;
    }
    const made = makeWeekendItem(existing, { timetableId, day, category: cat, title, startTime: startTime || null, minutes, memo });
    if (made) onSave(made);
  };

  return (
    <BottomSheet title={`${item ? '토·일 항목 고치기' : '토·일 항목 추가'} · ${day === 6 ? '토' : '일'}요일`} onClose={onClose}>
      <div className="space-y-3 font-sans">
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
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className="flex-1 !bg-rose-500 disabled:!bg-stone-300" disabled={!canSave} onClick={save}>
            {item ? '저장' : '넣기'}
          </Button>
          {item && onDelete && (
            <Button variant="danger" onClick={() => onDelete(item)}>
              삭제
            </Button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
