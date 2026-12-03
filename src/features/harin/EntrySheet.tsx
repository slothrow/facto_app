// 일정 넣기·고치기 시트 하나(docs/harin/DESIGN.md "넣기·고치기", 시안 ②).
// 빈 칸 탭 → "새 일정", 블록 탭 → "고치기"(같은 칸 + [삭제]). 종류 → 학원/숙제/이름 → 요일 여러 개 → 시간 → 요약 → 저장.
// 폰: 바텀시트(최대 높이 75%, 안쪽 스크롤). PC: 오른쪽 칸(variant="panel").
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { fromMinutes, shortTime, toMinutes } from '../../engine/classTime.ts';
import { BLOCK_SHORT_MAX, DEFAULT_TRAVEL, charCount, clipChars, findKidCategory, homeworkAppliesOn, itemsOfBlock } from '../../engine/harin/index.ts';
import { newId, type KidActivityRow, type KidBlockItemRow, type KidBlockRow, type KidCategoryRow, type KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { applyEditEntry, applyNewEntry, checkDays, lengthForHomeworks, shiftEnd, type EntryForm } from './entryModel.ts';
import { ACADEMY_PALETTE, HARIN_COLORS, paletteOf } from './harinTheme.ts';
import { WEEKDAY_LABEL } from './harinModel.ts';

export type EntryMode =
  | { kind: 'new'; weekday: number; start: string; homeworkIds?: string[] }
  | { kind: 'edit'; block: KidBlockRow };

export interface EntryResult {
  blocks: KidBlockRow[];
  items: KidBlockItemRow[];
  message: string;
}

const WEEKEND_ONLY = ['자체수업', '체험학습'];

const chip = (on: boolean) =>
  `inline-flex min-h-[38px] items-center gap-1 rounded-full border px-3 text-[14px] font-semibold ${on ? 'border-[#2B2622] bg-[#2B2622] text-white' : 'border-[#EDE7DD] bg-white text-[#6E655D]'}`;

export function EntrySheet({
  mode, timetableId, blocks, items, categories, activities, homeworks, range, dateOf, variant, onSave, onDelete, onNewHomework, onCreateActivity, onClose,
}: {
  mode: EntryMode;
  timetableId: string;
  blocks: KidBlockRow[];
  items: KidBlockItemRow[];
  categories: KidCategoryRow[];
  activities: KidActivityRow[];
  /** 사용 중인 숙제 */
  homeworks: KidHomeworkRow[];
  /** 시간표 보이는 범위(분). 입력도 이 안에서만 */
  range: { start: number; end: number };
  /** 요일(1~5) → 이번 주 날짜 */
  dateOf: (weekday: number) => string;
  variant: 'sheet' | 'panel';
  onSave: (r: EntryResult) => void;
  onDelete: (b: KidBlockRow) => void;
  onNewHomework: () => void;
  onCreateActivity: (a: KidActivityRow) => void;
  onClose: () => void;
}) {
  const edit = mode.kind === 'edit' ? mode.block : null;
  const studyCat = findKidCategory(categories, '숙제');
  // 평일 시트의 종류: 학교/학원/숙제/식사/휴식/기타 + 직접 만든 종류(자체수업·체험학습은 평일에 안 씀. 이미 그 종류인 일정을 고칠 때만 보임)
  const kinds = categories.filter((c) => !c.isTravel && (!WEEKEND_ONLY.includes(c.name) || c.id === edit?.categoryId)).sort((a, b) => a.sort - b.sort);
  const initialCat = edit ? categories.find((c) => c.id === edit.categoryId) : (mode.kind === 'new' && mode.homeworkIds?.length ? studyCat : undefined) ?? studyCat ?? kinds[0];
  const [cat, setCat] = useState<KidCategoryRow | undefined>(initialCat);
  const [activityId, setActivityId] = useState<string | null>(edit?.activityId ?? null);
  const [title, setTitle] = useState(edit?.title ?? '');
  const [shortName, setShortName] = useState(edit?.shortName ?? '');
  const initialHw = edit ? itemsOfBlock(items, edit.id).map((i) => i.homeworkId).filter((x): x is string => Boolean(x)) : mode.kind === 'new' ? (mode.homeworkIds ?? []) : [];
  const [hwIds, setHwIds] = useState<string[]>(initialHw);
  const [memos, setMemos] = useState<Record<string, string>>(() => Object.fromEntries((edit ? itemsOfBlock(items, edit.id) : []).filter((i) => i.homeworkId && i.memo).map((i) => [i.homeworkId as string, i.memo as string])));
  const [memoFor, setMemoFor] = useState<string | null>(null);
  const pressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const baseDay = edit ? edit.weekday : mode.kind === 'new' ? mode.weekday : 1;
  const [days, setDays] = useState<number[]>([baseDay]);
  const startInit = edit ? toMinutes(edit.startTime) : mode.kind === 'new' ? toMinutes(mode.start) : range.start;
  const defLen = edit ? toMinutes(edit.endTime) - toMinutes(edit.startTime) : lengthForHomeworks(homeworks.filter((h) => initialHw.includes(h.id)), cat?.defaultMinutes ?? 50);
  const [start, setStart] = useState(startInit);
  const [end, setEnd] = useState(Math.min(range.end, startInit + defLen));
  const [touched, setTouched] = useState(Boolean(edit));
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [newAcademy, setNewAcademy] = useState<string | null>(null);

  const isStudy = Boolean(cat && studyCat && cat.id === studyCat.id);
  // 숙제 칩: 숙제 종류, 또는 학원·장소를 고른 뒤(학원·도서관 안에서 숙제를 하는 경우). 학원 수업 시간은 고정이라 숙제 길이로 늘리지 않는다
  const showHw = isStudy || Boolean(cat?.isActivity && activityId);
  const chosenHw = homeworks.filter((h) => hwIds.includes(h.id));
  const hwSum = chosenHw.reduce((m, h) => m + (h.minutes ?? 0), 0);
  const startS = fromMinutes(start);
  const endStr = end >= 24 * 60 ? '24:00' : fromMinutes(end);

  // 숙제를 고르면(시간을 직접 안 바꿨을 때) 칸 길이를 숙제 합계에 맞춘다
  const pickHw = (id: string) => {
    const next = hwIds.includes(id) ? hwIds.filter((x) => x !== id) : [...hwIds, id];
    setHwIds(next);
    if (isStudy && !touched && !edit) setEnd(Math.min(range.end, start + lengthForHomeworks(homeworks.filter((h) => next.includes(h.id)), cat?.defaultMinutes ?? 50)));
  };
  const pickCat = (c: KidCategoryRow) => {
    setCat(c);
    setError(null);
    if (!c.isActivity) setActivityId(null);
    if (!touched && !edit) setEnd(Math.min(range.end, start + (c.id === studyCat?.id ? lengthForHomeworks(chosenHw, c.defaultMinutes) : c.defaultMinutes)));
  };
  const stepStart = (d: number) => {
    const s = Math.max(range.start, Math.min(range.end - 10, start + d));
    setStart(s);
    setEnd(Math.min(range.end, shiftEnd(startS, endStr, s)));
    setTouched(true);
  };
  const stepEnd = (d: number) => {
    setEnd(Math.max(start + 10, Math.min(range.end, end + d)));
    setTouched(true);
  };
  const toggleDay = (d: number) => {
    if (edit && d === edit.weekday) return;
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  };

  const form: EntryForm | null = cat ? { category: cat, activityId: cat.isActivity ? activityId : null, title, shortName, homeworkIds: showHw ? hwIds : [], memos, days, start: startS, end: endStr } : null;
  const checks = useMemo(
    () => (form ? checkDays({ blocks, ignoreId: edit?.id, days, start: startS, end: endStr, limit: range }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blocks, edit?.id, days, startS, endStr, range.start, range.end, Boolean(form)],
  );
  const conflictDays = checks.filter((c) => !c.placement.ok);
  const dayName = (list: number[]) => list.map((d) => WEEKDAY_LABEL[d]).join('·');
  const needsActivity = Boolean(cat?.isActivity);
  const canSave = Boolean(form) && days.length > 0 && (!needsActivity || Boolean(activityId)) && end > start;

  const save = () => {
    if (!form || !canSave) return;
    if (edit) {
      const r = applyEditEntry({ block: edit, blocks, items, form, homeworks, limit: range });
      if (!r.ok) return setError(r.reason);
      onSave({ blocks: r.blocks, items: r.items, message: r.copied.length ? `고치고 ${dayName(r.copied)}에 복사했어요` : '고쳤어요' });
      return;
    }
    const r = applyNewEntry({ timetableId, blocks, items, form, homeworks, limit: range });
    if (r.added.length === 0) return setError(r.skipped[0]?.reason ?? '넣을 수 없어요');
    onSave({ blocks: r.blocks, items: r.items, message: `${dayName(r.added)}에 넣었어요${r.skipped.length ? ` (${dayName(r.skipped.map((s) => s.day))}은 겹쳐서 건너뜀)` : ''}` });
  };

  // 숙제 칩: 그 요일에 하는 숙제를 먼저, 검색
  const firstDate = dateOf(days[0] ?? baseDay);
  const due = new Set(homeworks.filter((h) => homeworkAppliesOn(h, firstDate)).map((h) => h.id));
  const hwList = homeworks
    .filter((h) => !query.trim() || h.name.includes(query.trim()))
    .sort((a, b) => Number(due.has(b.id)) - Number(due.has(a.id)) || a.sort - b.sort);
  const freeItems = edit ? itemsOfBlock(items, edit.id).filter((i) => !i.homeworkId) : [];

  const rank = [...activities].sort((a, b) => a.sort - b.sort).findIndex((a) => a.id === activityId);
  const pal = paletteOf(cat, activities.find((a) => a.id === activityId), Math.max(0, rank));
  const shownName = (() => {
    const t = title.trim();
    if (t) return charCount(t) > BLOCK_SHORT_MAX ? clipChars(shortName || t, BLOCK_SHORT_MAX) : t;
    const a = activities.find((x) => x.id === activityId);
    return a ? clipChars(a.shortName || a.name, BLOCK_SHORT_MAX) : (cat?.name ?? '');
  })();

  const heading = edit ? `고치기 · ${WEEKDAY_LABEL[edit.weekday]}요일 ${shortTime(edit.startTime)}` : `새 일정 · ${WEEKDAY_LABEL[baseDay]}요일 ${shortTime(startInit ? fromMinutes(startInit) : '13:00')}`;

  const body = (
    <>
      <Label>종류</Label>
      <div className="flex flex-wrap gap-1.5">
        {kinds.map((c) => (
          <button key={c.id} type="button" aria-pressed={cat?.id === c.id} onClick={() => pickCat(c)} className={chip(cat?.id === c.id)}>
            {c.name}
          </button>
        ))}
      </div>

      {needsActivity && (
        <>
          <Label>학원·장소</Label>
          <div className="flex flex-wrap gap-1.5">
            {[...activities].sort((a, b) => a.sort - b.sort).map((a) => (
              <button key={a.id} type="button" aria-pressed={activityId === a.id} onClick={() => setActivityId(a.id)} className={chip(activityId === a.id)}>
                {a.emoji} {a.name}
              </button>
            ))}
            {newAcademy === null ? (
              <button type="button" onClick={() => setNewAcademy('')} className={chip(false)}>
                ＋ 새 학원·장소
              </button>
            ) : (
              <span className="flex w-full items-center gap-1.5">
                <input autoFocus value={newAcademy} maxLength={30} onChange={(e) => setNewAcademy(e.target.value)} placeholder="학원·장소 이름" className="h-10 min-w-0 flex-1 rounded-xl border border-[#EDE7DD] px-3 text-[15px]" />
                <button
                  type="button"
                  disabled={!newAcademy.trim()}
                  onClick={() => {
                    const name = newAcademy.trim();
                    const a: KidActivityRow = { id: newId(), name, emoji: '📚', color: ACADEMY_PALETTE[activities.length % ACADEMY_PALETTE.length].bg, place: null, memo: null, travelMinutes: DEFAULT_TRAVEL, isHome: false, sort: activities.reduce((m, x) => Math.max(m, x.sort), 0) + 1, shortName: charCount(name) > 5 ? clipChars(name, 5) : null };
                    onCreateActivity(a);
                    setActivityId(a.id);
                    setNewAcademy(null);
                  }}
                  className="h-10 rounded-xl bg-[#2B2622] px-3 text-sm font-bold text-white disabled:opacity-40"
                >
                  만들기
                </button>
              </span>
            )}
          </div>
        </>
      )}

      {showHw && (
        <>
          <Label>{isStudy ? '할 숙제 (여러 개 선택 · 이름 옆은 예상 시간)' : '여기서 할 숙제 (선택 · 안 골라도 돼요)'}</Label>
          {homeworks.length > 8 && (
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="숙제 찾기" className="mb-1.5 h-10 w-full rounded-xl border border-[#EDE7DD] px-3 text-[15px]" />
          )}
          <div className="flex flex-wrap gap-1.5">
            {hwList.map((h) => {
              const on = hwIds.includes(h.id);
              return (
                <button
                  key={h.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${h.name}${memos[h.id] ? ` 메모 ${memos[h.id]}` : ''} (길게 누르면 메모)`}
                  onClick={() => {
                    if (longPressed.current) return void (longPressed.current = false);
                    pickHw(h.id);
                  }}
                  onPointerDown={() => {
                    longPressed.current = false;
                    pressTimer.current = window.setTimeout(() => {
                      longPressed.current = true;
                      if (!hwIds.includes(h.id)) pickHw(h.id);
                      setMemoFor(h.id);
                    }, 500);
                  }}
                  onPointerUp={() => pressTimer.current && window.clearTimeout(pressTimer.current)}
                  onPointerLeave={() => pressTimer.current && window.clearTimeout(pressTimer.current)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (!hwIds.includes(h.id)) pickHw(h.id);
                    setMemoFor(h.id);
                  }}
                  className={`${chip(false)} select-none [-webkit-touch-callout:none] ${on ? '!border-[#E7C969] !bg-[#FFF0C4] !text-[#7A5A00]' : ''}`}
                >
                  {h.name}
                  {h.minutes ? <span className="text-[11.5px] font-medium opacity-75">{h.minutes}분</span> : null}
                  {memos[h.id] ? <span className="text-[11.5px] font-medium opacity-75">· {memos[h.id]}</span> : null}
                </button>
              );
            })}
            <button type="button" onClick={onNewHomework} className={chip(false)}>
              ＋ 새 숙제
            </button>
          </div>
          {memoFor && homeworks.find((h) => h.id === memoFor) && (
            <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-[#FFF8E0] p-2">
              <span className="shrink-0 text-[12.5px] font-bold text-[#7A5A00]">{homeworks.find((h) => h.id === memoFor)?.name} 메모</span>
              <input autoFocus value={memos[memoFor] ?? ''} maxLength={60} onChange={(e) => setMemos({ ...memos, [memoFor]: e.target.value })} placeholder="예: 1~10쪽" className="h-9 min-w-0 flex-1 rounded-lg border border-[#EDE7DD] bg-white px-2 text-[14px]" />
              <button type="button" onClick={() => setMemoFor(null)} className="h-9 shrink-0 rounded-lg bg-[#2B2622] px-3 text-[13px] font-bold text-white">확인</button>
            </div>
          )}
          {hwIds.length > 0 && !memoFor && <p className="mt-1.5 text-[12px] text-[#9A9088]">숙제 칩을 길게 누르면 메모(예: 1~10쪽)를 적을 수 있어요.</p>}
          {freeItems.length > 0 && <p className="mt-1.5 text-[12px] text-[#9A9088]">직접 적은 할 일: {freeItems.map((i) => i.title).join(', ')} (그대로 둬요)</p>}
        </>
      )}

      {!needsActivity && (
        <>
          <Label>
            이름 <span className="font-normal">({isStudy ? '예: 도서관' : '선택'})</span>
          </Label>
          <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={cat?.name ?? ''} className="h-11 w-full rounded-xl border border-[#EDE7DD] px-3 text-[15px]" />
        </>
      )}
      {charCount(title.trim()) > BLOCK_SHORT_MAX && (
        <>
          <Label>
            시간표 칸에 보일 이름 <span className="float-right" style={{ color: HARIN_COLORS.accent }}>{charCount(shortName)}/{BLOCK_SHORT_MAX}자</span>
          </Label>
          <input value={shortName} maxLength={BLOCK_SHORT_MAX} onChange={(e) => setShortName(clipChars(e.target.value, BLOCK_SHORT_MAX))} placeholder={clipChars(title, BLOCK_SHORT_MAX)} className="h-11 w-full rounded-xl border border-[#E0607E] px-3 text-[15px]" />
        </>
      )}
      <div className="mt-2 flex items-center gap-2.5 text-[12px] text-[#9A9088]">
        <span className="inline-block w-[84px] whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11.5px] font-bold" style={{ background: pal.bg, color: pal.ink }}>
          {shownName}
        </span>
        칸 안에서 이렇게 보여요
      </div>

      <Label>요일 (여러 개{edit ? ' · 더 고르면 그 요일에 복사' : ''})</Label>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((d) => {
          const on = days.includes(d);
          return (
            <button key={d} type="button" aria-pressed={on} onClick={() => toggleDay(d)} className={`flex h-10 items-center justify-center rounded-xl border text-[15px] ${on ? 'border-[#2B2622] bg-[#2B2622] text-white' : 'border-[#EDE7DD] text-[#6E655D]'}`}>
              {WEEKDAY_LABEL[d]}
            </button>
          );
        })}
      </div>

      <Label>시간 (10분 단위)</Label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
        <Stepper value={shortTime(startS)} onMinus={() => stepStart(-10)} onPlus={() => stepStart(10)} label="시작" />
        <span className="text-[#9A9088]">~</span>
        <Stepper value={shortTime(endStr)} onMinus={() => stepEnd(-10)} onPlus={() => stepEnd(10)} label="끝" />
      </div>

      <p className="mt-2 text-[12.5px] text-[#6E655D]" role="status">
        {showHw && hwSum > 0 ? `숙제 합계 ${hwSum}분 · ` : ''}칸 {end - start}분 ·{' '}
        {conflictDays.length === 0 ? `${dayName(days)} 모두 비어 있어요 ✓` : <span className="text-[#C2413C]">{dayName(conflictDays.map((c) => c.day))} 겹쳐요: {conflictDays[0].placement.ok ? '' : conflictDays[0].placement.reason}</span>}
      </p>
      {error && <p className="mt-1 text-[13px] font-semibold text-[#C2413C]">{error}</p>}
    </>
  );

  const actions = (
    <div className="flex gap-2 border-t border-[#F4EFE7] bg-white pt-3">
      {edit ? (
        <button type="button" onClick={() => onDelete(edit)} className="h-12 w-[72px] shrink-0 rounded-2xl border border-[#F1D0CE] bg-white text-[15px] font-bold text-[#C2413C]">
          삭제
        </button>
      ) : (
        <button type="button" onClick={onClose} className="h-12 w-24 shrink-0 rounded-2xl bg-[#F4F1EC] text-[16px] font-bold text-[#6E655D]">
          취소
        </button>
      )}
      <button type="button" disabled={!canSave} onClick={save} className="h-12 min-w-0 flex-1 rounded-2xl text-[16px] font-bold text-white disabled:opacity-40" style={{ background: HARIN_COLORS.accent }}>
        {edit ? (days.length > 1 ? `저장 + ${dayName(days.filter((d) => d !== edit.weekday))}에 복사` : '저장') : `${dayName(days)}요일에 넣기`}
      </button>
    </div>
  );

  if (variant === 'panel') {
    return (
      <section aria-label={heading} className="flex min-h-0 flex-col">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[17px] font-bold">{heading}</h3>
          <button type="button" onClick={onClose} aria-label="닫기" className="h-9 rounded-full px-3 text-sm text-[#6E655D]">
            닫기
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto pb-3">{body}</div>
        {actions}
      </section>
    );
  }
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[rgba(30,25,20,.35)]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={heading} className="flex max-h-[75vh] w-full max-w-[480px] flex-col rounded-t-[22px] bg-white pt-2.5 font-sans shadow-[0_-6px_20px_rgba(0,0,0,.12)]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-2.5 h-1 w-10 rounded bg-[#DDD]" />
        <h3 className="px-4 pb-2 text-[17px] font-bold">{heading}</h3>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">{body}</div>
        <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{actions}</div>
      </div>
    </div>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <div className="mt-3 mb-1.5 text-[12px] font-bold text-[#9A9088]">{children}</div>;
}

function Stepper({ value, onMinus, onPlus, label }: { value: string; onMinus: () => void; onPlus: () => void; label: string }) {
  return (
    <div className="flex h-11 min-w-0 items-center justify-between rounded-xl border border-[#EDE7DD] px-1">
      <button type="button" aria-label={`${label} 10분 빠르게`} onClick={onMinus} className="h-8 w-7 shrink-0 rounded-[10px] bg-[#F4F1EC] text-lg text-[#6E655D]">
        −
      </button>
      <b className="text-[16px] tabular-nums">{value}</b>
      <button type="button" aria-label={`${label} 10분 늦게`} onClick={onPlus} className="h-8 w-7 shrink-0 rounded-[10px] bg-[#F4F1EC] text-lg text-[#6E655D]">
        ＋
      </button>
    </div>
  );
}

