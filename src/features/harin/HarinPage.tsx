// 하린이 시간표 화면(SPEC_harin 2·3·7·14장). 주소 #/harin. 하단 탭 없이 전체 화면, 파스텔 톤.
// [주간](기본): 월~금 5일 한 화면(폰 세로는 칸이 좁아 보기 전용 + 블록 탭 상세). [하루]: 한 요일을 크게 + 시간순 목록.
// 편집(편성 시뮬레이터 방식): 블록 탭 → 선택 → 칸 탭으로 옮기기 / 다시 탭하면 고치기.
// 끌기: PC는 마우스로 5px 이상, 폰은 0.25초 길게 눌러서. 선택한 블록 아래 손잡이를 끌면 길이 조절.
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { navigate } from '../../app/router.ts';
import { todayStr, useRoster } from '../../app/RosterContext.tsx';
import { ConfirmDialog } from '../../components/ui.tsx';
import { fromMinutes, shortTime, toMinutes } from '../../engine/classTime.ts';
import {
  INPUT_END,
  INPUT_START,
  KID_WEEKDAYS,
  agendaWeekday,
  copyItemsToDays,
  currentWeekDates,
  autoHomeworkOfBlock,
  autoHomeworkPlacements,
  findKidCategory,
  homeworkAppliesOn,
  homeworkMemoOn,
  makeItem,
  makeWeekendItem,
  type GrowLayout,
  itemDone,
  itemsOfBlock,
  matchingBlocks,
  blockLook,
  buildTravelBlocks,
  canPlaceKid,
  dayAgenda,
  durationOf,
  mainTimetable,
  visibleRange,
  type TravelBlock,
} from '../../engine/harin/index.ts';
import { addDays } from '../../engine/dates.ts';
import { dropStart, grabOffset, snapMinutes } from '../../engine/timeRange.ts';
import { newId, type KidActivityRow, type KidHomeworkRow, type KidBlockItemRow, type KidBlockRow, type KidCategoryRow, type KidWeekendItemRow } from '../../storage/rosterTypes.ts';
import { useMedia } from '../simulator/useSimEditor.ts';
import { BlockSheet, CopySheet, TravelSheet, type BlockSheetMode } from './BlockSheets.tsx';
import { HarinGrid, type GridBlock, type GridPreview } from './HarinGrid.tsx';
import { BlockMenuSheet, QuickAddSheet, WeekendItemSheet } from './TapSheets.tsx';
import { WeekendBoard } from './WeekendBoard.tsx';
import { weekendEntries } from './weekendModel.ts';
import { ManageSheet, type ManageTab } from './ManageSheet.tsx';
import { ImageSheet } from './ImageSheet.tsx';
import type { LegendItem } from './HarinPoster.tsx';
import { HomeworkBadge, HomeworkChecklist, HomeworkDaySheet, HomeworkPanel, HomeworkWeekStrip, useKidHomework, type WeekStripDay } from './HomeworkParts.tsx';
import { BlockItemsView, DayChips, DayList, ViewToggle, loadView, saveView, useSwipe, type HarinView } from './ViewParts.tsx';
import { WEEKDAY_LABEL, copyToDays, defaultEnd, makeBlock, moveBlock, newTimetable, replaceBlock, setTravel } from './harinModel.ts';
import { useHarinEditor } from './useHarinEditor.ts';

type Drag = { kind: 'move' | 'resize'; id: string; offset: number; touch: boolean };

export function HarinPage() {
  const { data, showToast } = useAppData();
  const { roster, mutate } = useRoster();
  const phonePortrait = useMedia('(max-width: 767px) and (orientation: portrait)');
  const [view, setViewState] = useState<HarinView>(loadView);
  const setView = (v: HarinView) => {
    setViewState(v);
    saveView(v);
    setSelectedId(null);
  };
  const timetables = useMemo(() => [...roster.kidTimetables].sort((a, b) => a.sort - b.sort), [roster.kidTimetables]);
  const main = mainTimetable(timetables);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const current = timetables.find((t) => t.id === pickedId) ?? main;
  const todayWd = agendaWeekday(todayStr());
  const [day, setDay] = useState<number>(todayWd);
  const { blocks, items, apply, undo, redo, canUndo, canRedo } = useHarinEditor(current?.id ?? null);
  const mdUp = useMedia('(min-width: 768px)');
  const lgUp = useMedia('(min-width: 1024px)');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<BlockSheetMode | null>(null);
  const [travelSheet, setTravelSheet] = useState<TravelBlock | null>(null);
  const [copyOf, setCopyOf] = useState<KidBlockRow | null>(null);
  const [itemsCopyOf, setItemsCopyOf] = useState<KidBlockRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<KidBlockRow | null>(null);
  const [manage, setManage] = useState<ManageTab | null>(null);
  /** 숙제 수정 화면으로 바로 갈 때의 숙제 id('new' = 새 숙제) */
  const [manageHw, setManageHw] = useState<string | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [quick, setQuick] = useState<{ weekday: number; start: string } | null>(null);
  const [weekendSheet, setWeekendSheet] = useState<{ item: KidWeekendItemRow | null } | null>(null);
  const layoutRef = useRef<GrowLayout | null>(null);
  const [hwDate, setHwDate] = useState<string | null>(null);
  const hw = useKidHomework();
  const today = todayStr();
  const weekDays = currentWeekDates(today);
  /** 그 요일(1~5)의 이번 주 날짜 */
  const dateOf = (wd: number) => weekDays[wd - 1];
  const [drag, setDrag] = useState<Drag | null>(null);
  const [preview, setPreview] = useState<GridPreview | null>(null);
  const justDragged = useRef(0);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  );

  const acts = roster.kidActivities;
  const cats = roster.kidCategories;
  const travel = useMemo(() => buildTravelBlocks(blocks, acts), [blocks, acts]);
  const travelCat = cats.find((c) => c.isTravel);
  /** 연결된 숙제를 체크한 할 일 id(블록 안에서도 취소선) */
  const doneItemIds = (b: KidBlockRow, list: KidBlockItemRow[]) =>
    new Set(list.filter((i) => itemDone(i, dateOf(b.weekday), roster.kidHomeworkChecks)).map((i) => i.id));
  /** 숙제와 연결된 할 일 옆에 그날 숙제 메모를 작게 */
  const itemNotes = (b: KidBlockRow, list: KidBlockItemRow[]) => {
    const m = new Map<string, string>();
    for (const i of list) {
      const h = i.homeworkId ? roster.kidHomeworks.find((x) => x.id === i.homeworkId) : undefined;
      const note = h ? homeworkMemoOn(h, dateOf(b.weekday)) : null;
      if (note) m.set(i.id, note);
    }
    return m;
  };
  // 숙제 화면의 "하는 날" → 시간표 블록(도서관/공부·학원) 아래에 자동으로 붙는 숙제
  const placements = autoHomeworkPlacements({
    weekDates: weekDays,
    blocks,
    items,
    homeworks: roster.kidHomeworks,
    studyCategoryId: findKidCategory(cats, '숙제')?.id ?? null,
  });
  const autoRows = (b: KidBlockRow) => autoHomeworkOfBlock(placements, items, b.id).map((h) => ({ homework: h, done: hw.isDone(dateOf(b.weekday), h.id) }));
  const autoOf = (b: KidBlockRow) =>
    autoRows(b).map(({ homework: h, done }) => ({ id: h.id, emoji: h.emoji, name: h.name, minutes: h.minutes, memo: homeworkMemoOn(h, dateOf(b.weekday)), done }));
  const grid: GridBlock[] = blocks.map((b) => {
    const its = itemsOfBlock(items, b.id);
    return { block: b, look: blockLook(b, acts, cats), items: its, doneItemIds: doneItemIds(b, its), itemNotes: itemNotes(b, its), autoHomework: autoOf(b) };
  });
  const range = visibleRange(data.settings.harin, [...blocks, ...travel]);
  /** 폰 세로 주간: 칸이 좁아서 이미지와 같은 글자 + 늘임표로 그린다(편집은 PC·하루 보기와 똑같이 탭 메뉴) */
  const phoneWeek = view === 'week' && phonePortrait;
  const days = view === 'day' ? [day] : [...KID_WEEKDAYS];
  const swipe = useSwipe(
    (dir) => setDay((d) => Math.min(5, Math.max(1, d + dir))),
    () => drag !== null || Date.now() - justDragged.current < 600 || sheet !== null || menuId !== null || quick !== null,
  );
  useEffect(() => setSelectedId(null), [view]);
  const selected = blocks.find((b) => b.id === selectedId) ?? null;
  // 이미지 범례: 쓴 학원 → 쓴 종류(학원 제외) → 이동
  const legend: LegendItem[] = [
    ...acts.filter((a) => blocks.some((b) => b.activityId === a.id)).sort((a, b) => a.sort - b.sort).map((a) => ({ emoji: a.emoji, name: a.name, color: a.color })),
    ...cats
      .filter((c) => !c.isTravel && !c.isActivity && blocks.some((b) => b.categoryId === c.id && !b.activityId))
      .sort((a, b) => a.sort - b.sort)
      .map((c) => ({ emoji: c.emoji, name: c.name, color: c.color })),
    ...(travel.length ? [{ emoji: travelCat?.emoji ?? '🚶', name: travelCat?.name ?? '이동', color: null }] : []),
  ];
  /** 시간표의 "숙제" 종류 블록(탭하면 그날 숙제가 같이 보인다) */
  const isHomeworkBlock = (b: KidBlockRow) => {
    const c = cats.find((x) => x.id === b.categoryId);
    return Boolean(c && !c.isTravel && !c.isActivity && c.name === '숙제');
  };
  const labelOf = (b: KidBlockRow) => {
    const l = blockLook(b, acts, cats);
    return `${l.emoji} ${l.name}`;
  };

  // ---------- 조작 ----------
  const tryMove = (b: KidBlockRow, weekday: number, start: string, end?: string) => {
    const p = canPlaceKid(blocks, b, weekday, start, end);
    if (!p.ok) {
      showToast(`놓을 수 없어요: ${p.reason}`);
      return false;
    }
    const next = end ? { ...b, weekday, startTime: start, endTime: end } : moveBlock(b, weekday, start);
    apply(replaceBlock(blocks, next));
    return true;
  };

  const onCell = (weekday: number, start: string) => {
    if (!current) return;
    if (selected) {
      if (tryMove(selected, weekday, start)) {
        showToast(`${WEEKDAY_LABEL[weekday]} ${shortTime(start)}로 옮겼어요`);
        setSelectedId(null);
      }
      return;
    }
    if (toMinutes(start) < toMinutes(INPUT_START) || toMinutes(start) >= toMinutes(INPUT_END)) return;
    setQuick({ weekday, start });
  };

  /** 짧게 누르기 = 바로 편집 메뉴(길게 누르기 = 이동은 끌기 센서가 맡는다) */
  const onBlock = (id: string) => {
    if (Date.now() - justDragged.current < 400) return; // 끌기 끝의 클릭은 무시
    setSelectedId(null);
    setMenuId(id);
  };

  // 빈 칸 메뉴 → 만들기
  const newBlockAt = (cat: KidCategoryRow, weekday: number, start: string, activity?: KidActivityRow) => {
    if (!current) return;
    const b = makeBlock({ timetableId: current.id, weekday, startTime: start, endTime: defaultEnd(start, cat.defaultMinutes), category: cat, activityId: activity?.id ?? null });
    if (canPlaceKid(blocks, b, weekday, start, b.endTime).ok) {
      apply([...blocks, b], '넣었어요');
      return true;
    }
    return false;
  };
  const quickPick = (cat: KidCategoryRow | null, title?: string) => {
    if (!quick) return;
    setSheet({ kind: 'new', weekday: quick.weekday, start: quick.start, categoryId: cat?.id, title });
    setQuick(null);
  };
  const quickActivity = async (a: KidActivityRow, isNew: boolean) => {
    if (!quick) return;
    const cat = cats.find((c) => c.isActivity);
    const q = quick;
    setQuick(null);
    if (!cat) return;
    if (isNew) await mutate({ upsert: { kidActivities: [a] } }, '학원을 만들었어요');
    if (!newBlockAt(cat, q.weekday, q.start, a)) setSheet({ kind: 'new', weekday: q.weekday, start: q.start, categoryId: cat.id, activityId: a.id });
  };

  const saveBlock = (b: KidBlockRow, blockItems: KidBlockItemRow[]) => {
    const exists = blocks.some((x) => x.id === b.id);
    // 이 블록의 할 일은 편집 창의 목록으로 바꾼다(순서대로 sort를 다시 매김)
    const nextItems = [...items.filter((i) => i.blockId !== b.id), ...blockItems.map((i, k) => ({ ...i, blockId: b.id, sort: k + 1 }))];
    apply(exists ? replaceBlock(blocks, b) : [...blocks, b], exists ? '고쳤어요' : '넣었어요', nextItems);
    setSheet(null);
    setMenuId(null);
    setSelectedId(null);
    if (b.weekday !== day && phonePortrait) setDay(b.weekday);
  };

  const doDelete = (b: KidBlockRow) => {
    apply(blocks.filter((x) => x.id !== b.id), '지웠어요 (되돌리기 가능)');
    setConfirmDelete(null);
    setSheet(null);
    setMenuId(null);
    setSelectedId(null);
  };

  /** 블록 안 할 일만 다른 요일의 같은 블록들에 복사(SPEC_harin 18장) */
  const doCopyItems = (src: KidBlockRow, weekdays: number[]) => {
    const r = copyItemsToDays(blocks, items, src, weekdays);
    if (r.applied.length) {
      const removeIds = new Set((r.change.remove?.kidBlockItems ?? []).map((i) => i.id));
      apply(blocks, '', [...items.filter((i) => !removeIds.has(i.id)), ...(r.change.upsert?.kidBlockItems ?? [])]);
    }
    const names = (list: number[]) => list.map((d) => WEEKDAY_LABEL[d]).join('·');
    showToast(
      r.applied.length === 0
        ? `복사하지 못했어요(${names(r.skipped)}에 같은 일정이 없어요)`
        : `${names(r.applied)}의 같은 일정에 할 일을 복사했어요${r.skipped.length ? ` (${names(r.skipped)}은 같은 일정이 없어 건너뜀)` : ''}`,
    );
    setItemsCopyOf(null);
  };

  const doCopy = (src: KidBlockRow, weekdays: number[]) => {
    const r = copyToDays(blocks, src, weekdays);
    // 복사한 블록에는 할 일 목록도 같이 복사한다
    const created = r.next.filter((nb) => !blocks.some((x) => x.id === nb.id));
    const copiedItems = created.flatMap((nb) => itemsOfBlock(items, src.id).map((i) => ({ ...i, id: newId(), blockId: nb.id })));
    if (r.added.length) apply(r.next, '', [...items, ...copiedItems]);
    const addedText = r.added.map((d) => WEEKDAY_LABEL[d]).join('·');
    const skippedText = r.skipped.map((d) => WEEKDAY_LABEL[d]).join('·');
    showToast(
      r.added.length === 0
        ? `복사하지 못했어요(${skippedText}: 그 시간에 일정 있음)`
        : `${addedText}에 복사했어요${r.skipped.length ? ` (${skippedText}은 겹쳐서 건너뜀)` : ''}`,
    );
    setCopyOf(null);
    setSelectedId(null);
  };

  const setTravelMinutes = (t: TravelBlock, minutes: number | null) => {
    const owner = blocks.find((b) => b.id === t.ownerId);
    if (!owner) return;
    apply(replaceBlock(blocks, setTravel(owner, t.side, minutes)), minutes === 0 ? '이번만 이동 없음' : '이동 시간을 바꿨어요');
    setTravelSheet(null);
  };

  // ---------- 끌기 ----------
  const minStart = Math.max(range.start, toMinutes(INPUT_START));
  const maxEnd = Math.min(range.end, toMinutes(INPUT_END));
  /** 1분당 화면 높이(px) */
  const unitPx = () => {
    const col = document.querySelector('[data-harin-day]');
    return col ? col.getBoundingClientRect().height / (range.end - range.start) : 2;
  };
  const collision: CollisionDetection = (args) => {
    const hit = pointerWithin(args).find((h) => String(h.id).startsWith('cell:'));
    return hit ? [hit] : [];
  };
  const moveTarget = (overId: string | undefined, b: KidBlockRow, offset: number) => {
    if (!overId?.startsWith('cell:')) return null;
    const [wd, t] = overId.slice(5).split('|');
    const s = dropStart(toMinutes(t), offset, durationOf(b), minStart, maxEnd);
    return { weekday: Number(wd), start: fromMinutes(s) };
  };
  const resizeEnd = (b: KidBlockRow, dy: number) => {
    const layout = layoutRef.current;
    const blockEl = document.querySelector(`[data-harin-block="${b.id}"]`);
    const colEl = document.querySelector(`[data-harin-day="${b.weekday}"]`);
    // 늘임표(폰 주간)에서는 끝 위치 + 끌린 거리를 시각으로 되돌려 계산한다
    const e =
      layout && blockEl && colEl
        ? snapMinutes(layout.minuteAt(blockEl.getBoundingClientRect().bottom - colEl.getBoundingClientRect().top + dy))
        : snapMinutes(toMinutes(b.endTime) + dy / unitPx());
    return fromMinutes(Math.max(toMinutes(b.startTime) + 10, Math.min(toMinutes(INPUT_END), e)));
  };

  const onDragStart = (e: DragStartEvent) => {
    const [kind, id] = String(e.active.id).split(':') as ['block' | 'resize', string];
    const b = blocks.find((x) => x.id === id);
    if (!b) return;
    const ev = e.activatorEvent as MouseEvent | TouchEvent;
    const touch = 'touches' in ev;
    let offset = 0;
    if (kind === 'block') {
      const el = document.querySelector(`[data-harin-block="${id}"]`);
      const y = touch ? (ev.touches[0]?.clientY ?? 0) : ev.clientY;
      if (el) {
        const r = el.getBoundingClientRect();
        offset = grabOffset(y, r.top, r.height, durationOf(b));
      }
    }
    if (touch && navigator.vibrate) navigator.vibrate(30);
    setDrag({ kind: kind === 'resize' ? 'resize' : 'move', id, offset, touch });
    setSelectedId(id);
  };
  const onDragMove = (e: DragMoveEvent) => {
    if (!drag) return;
    const b = blocks.find((x) => x.id === drag.id);
    if (!b) return;
    if (drag.kind === 'resize') {
      const end = resizeEnd(b, e.delta.y);
      setPreview({ weekday: b.weekday, startTime: b.startTime, endTime: end, ok: canPlaceKid(blocks, b, b.weekday, b.startTime, end).ok });
      return;
    }
    const t = moveTarget(e.over ? String(e.over.id) : undefined, b, drag.offset);
    setPreview(t ? { weekday: t.weekday, startTime: t.start, endTime: fromMinutes(toMinutes(t.start) + durationOf(b)), ok: canPlaceKid(blocks, b, t.weekday, t.start).ok } : null);
  };
  const endDrag = () => {
    setDrag(null);
    setPreview(null);
    justDragged.current = Date.now();
  };
  const onDragEnd = (e: DragEndEvent) => {
    const cur = drag;
    endDrag();
    if (!cur) return;
    const b = blocks.find((x) => x.id === cur.id);
    if (!b) return;
    if (cur.kind === 'resize') {
      const end = resizeEnd(b, e.delta.y);
      if (end !== b.endTime && tryMove(b, b.weekday, b.startTime, end)) showToast(`${shortTime(b.startTime)}~${shortTime(end)}로 바꿨어요`);
      return;
    }
    // 길게 눌렀다가 움직이지 않고 떼면 그 일정이 선택된 채로 남는다(빈 칸을 누르면 그리로 옮겨요)
    const t = moveTarget(e.over ? String(e.over.id) : undefined, b, cur.offset);
    if (!t || (t.weekday === b.weekday && t.start === b.startTime)) return;
    if (tryMove(b, t.weekday, t.start)) {
      showToast(`${WEEKDAY_LABEL[t.weekday]} ${shortTime(t.start)}로 옮겼어요`);
      setSelectedId(null);
    }
  };

  // 주말(토/일) 칸(항목 + 숙제). 이번 주(토·일이면 곧 시작할 다음 주) 토·일 날짜
  const satDate = addDays(weekDays[4], 1);
  const sunDate = addDays(satDate, 1);
  const weekendList = current
    ? weekendEntries({ timetableId: current.id, satDate, sunDate, items: roster.kidWeekendItems, categories: cats, homeworks: roster.kidHomeworks, checks: roster.kidHomeworkChecks })
    : [];
  // 숙제 고르기 공통: 사용 중인 숙제, 그날 하는 숙제 id, 그날 메모
  const activeHw = roster.kidHomeworks.filter((h) => h.active);
  const dueIdsOn = (date: string) => new Set(activeHw.filter((h) => homeworkAppliesOn(h, date)).map((h) => h.id));
  const openHomeworkEdit = (id: string) => {
    setMenuId(null);
    setQuick(null);
    setWeekendSheet(null);
    setHwDate(null);
    setManageHw(id);
    setManage('homeworks');
  };
  const toggleBlockHomework = (b: KidBlockRow, h: KidHomeworkRow) => {
    const list = itemsOfBlock(items, b.id);
    const ex = list.find((i) => i.homeworkId === h.id);
    if (ex) {
      apply(blocks, '', items.filter((i) => i.id !== ex.id));
      return;
    }
    const it = makeItem(b.id, list, { title: h.name, minutes: h.minutes, homeworkId: h.id });
    if (it) apply(blocks, '숙제를 넣었어요', [...items, it]);
  };
  const quickHomework = (selected: KidHomeworkRow[]) => {
    if (!quick || !current) return;
    const q = quick;
    setQuick(null);
    const cat = findKidCategory(cats, '숙제');
    if (!cat) return;
    const sum = selected.reduce((m, h) => m + (h.minutes ?? 0), 0);
    const len = Math.min(120, Math.max(30, Math.ceil(sum / 10) * 10 || cat.defaultMinutes));
    const b = makeBlock({ timetableId: current.id, weekday: q.weekday, startTime: q.start, endTime: defaultEnd(q.start, len), category: cat });
    if (!canPlaceKid(blocks, b, q.weekday, q.start, b.endTime).ok) {
      setSheet({ kind: 'new', weekday: q.weekday, start: q.start, categoryId: cat.id });
      return;
    }
    const made: KidBlockItemRow[] = [];
    for (const h of selected) {
      const it = makeItem(b.id, made, { title: h.name, minutes: h.minutes, homeworkId: h.id });
      if (it) made.push(it);
    }
    apply([...blocks, b], '넣었어요', [...items, ...made]);
  };
  const toggleWeekendHomework = (h: KidHomeworkRow, day: 6 | 7) => {
    if (!current) return;
    const ex = roster.kidWeekendItems.find((i) => i.timetableId === current.id && i.day === day && i.homeworkId === h.id);
    if (ex) {
      void mutate({ remove: { kidWeekendItems: [ex] } }, '');
      return;
    }
    const cat = findKidCategory(cats, '숙제') ?? cats.find((c) => !c.isTravel && !c.isActivity);
    if (!cat) return;
    const it = makeWeekendItem(roster.kidWeekendItems, { timetableId: current.id, day, category: cat, title: h.name, minutes: h.minutes, homeworkId: h.id });
    if (it) void mutate({ upsert: { kidWeekendItems: [it] } }, '');
  };
  // 시간표 위 "해야 할 숙제"(월~금): 그날 숙제 + 시간표에서 붙은 일정 이름
  const weekStripDays: WeekStripDay[] = [1, 2, 3, 4, 5].map((wd) => ({
    weekday: wd,
    date: dateOf(wd),
    entries: placements
      .filter((p) => p.weekday === wd)
      .map((p) => {
        const pb = p.blockId ? blocks.find((x) => x.id === p.blockId) : undefined;
        return { homework: p.homework, done: hw.isDone(dateOf(wd), p.homework.id), memo: homeworkMemoOn(p.homework, dateOf(wd)), place: pb ? `${blockLook(pb, acts, cats).name} ${shortTime(pb.startTime)}` : null };
      }),
  }));
  const menuBlock = menuId ? (blocks.find((b) => b.id === menuId) ?? null) : null;

  const travelOwner = travelSheet ? blocks.find((b) => b.id === travelSheet.ownerId) : undefined;

  return (
    <div className="min-h-dvh bg-[#fff7f2] font-jua text-stone-800">
      <div className="mx-auto w-full max-w-[480px] px-3 pt-3 pb-[calc(7rem+env(safe-area-inset-bottom))] md:max-w-5xl md:px-6">
        <header className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="flex h-11 shrink-0 items-center rounded-full bg-white px-3 font-sans text-sm font-semibold text-stone-600 shadow-sm active:bg-stone-100"
          >
            ← 공부방
          </button>
          <h1 className="min-w-0 flex-1 truncate text-center text-2xl text-rose-500">🌷 하린이 시간표</h1>
          {current ? (
            <RoundButton label="관리(시간표·학원·종류·보기)" onClick={() => setManage('timetables')}>
              ⚙️
            </RoundButton>
          ) : (
            <span className="w-11 shrink-0" />
          )}
        </header>

        {!current ? (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
            <p className="mb-4 text-xl">아직 시간표가 없어요 🐣</p>
            <button
              type="button"
              onClick={() => void mutate({ upsert: { kidTimetables: [newTimetable(timetables, '2학기')] } }, '시간표를 만들었어요')}
              className="h-12 rounded-full bg-rose-400 px-6 text-xl text-white shadow active:bg-rose-500"
            >
              시간표 만들기
            </button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2">
              <select
                value={current.id}
                onChange={(e) => {
                  setPickedId(e.target.value);
                  setSelectedId(null);
                }}
                aria-label="시간표 고르기"
                className="h-11 min-w-0 flex-1 rounded-full border-2 border-rose-100 bg-white px-4 text-lg"
              >
                {timetables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.isMain ? '★ ' : ''}
                    {t.name}
                  </option>
                ))}
              </select>
              <RoundButton label="되돌리기" disabled={!canUndo} onClick={undo}>
                ↶
              </RoundButton>
              <RoundButton label="다시 실행" disabled={!canRedo} onClick={redo}>
                ↷
              </RoundButton>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <ViewToggle view={view} onChange={setView} />
              <button type="button" onClick={() => setImageOpen(true)} className="h-11 rounded-full bg-white text-lg text-rose-500 shadow-sm active:bg-rose-50">
                🖼️ 이미지·카톡
              </button>
            </div>
            {view === 'week' && (
              <HomeworkWeekStrip
                days={weekStripDays}
                todayWeekday={todayWd}
                hasAny={roster.kidHomeworks.length > 0}
                onToggle={(date, h) => hw.toggle(date, h)}
                onEdit={(h) => openHomeworkEdit(h.id)}
                onRegister={() => openHomeworkEdit('new')}
              />
            )}
            {current.memo && <p className="mb-2 px-2 font-sans text-sm text-stone-500">{current.memo}</p>}

            {view === 'day' && <DayChips day={day} todayWd={todayWd} onChange={setDay} />}

            <div className={view === 'day' ? 'md:flex md:items-start md:gap-4' : ''} {...(view === 'day' ? swipe : {})}>
            <div className={view === 'day' ? 'md:min-w-0 md:flex-1' : ''}>
            <DndContext
              sensors={sensors}
              collisionDetection={collision}
              onDragStart={onDragStart}
              onDragMove={onDragMove}
              onDragEnd={onDragEnd}
              onDragCancel={endDrag}
            >
              <HarinGrid
                days={days}
                range={range}
                blocks={grid}
                travel={travel}
                travelEmoji={travelCat?.emoji ?? '🚶'}
                editable
                compact={phoneWeek}
                fontPx={phoneWeek ? 13 : view === 'day' ? 22 : lgUp ? 20 : 17}
                layoutRef={layoutRef}
                dayHeader={view === 'week' ? (wd) => <HomeworkBadge date={dateOf(wd)} hw={hw} onOpen={setHwDate} /> : undefined}
                selectedId={selectedId}
                draggingId={drag?.kind === 'move' ? drag.id : null}
                preview={preview}
                onCell={onCell}
                onBlock={onBlock}
                onTravel={setTravelSheet}
                pxPerMin={view === 'day' ? (mdUp ? 2.2 : 2.4) : phoneWeek ? 1.2 : lgUp ? 1.9 : 1.7}
              />
            </DndContext>
            {view === 'week' && (
              <WeekendBoard
                className="mt-3"
                entries={weekendList}
                f={phoneWeek ? 15 : 20}
                onAdd={() => setWeekendSheet({ item: null })}
                onEntry={(entry) => (entry.homework ? setHwDate(entry.date ?? satDate) : setWeekendSheet({ item: entry.item ?? null }))}
              />
            )}
            </div>
            {view === 'day' && (
              <div className="mt-4 md:mt-0 md:w-72 md:shrink-0">
                <DayList items={dayAgenda(blocks, acts, cats, day)} weekday={day} isToday={day === todayWd && todayWd === new Date().getDay()}>
                  <HomeworkPanel date={dateOf(day)} hw={hw} title={`${WEEKDAY_LABEL[day]}요일 숙제`} />
                </DayList>
              </div>
            )}
            </div>
            <p className="mt-4 px-1 text-center font-sans text-sm leading-relaxed text-stone-500">
              빈 칸을 누르면 일정 넣기 · 일정을 짧게 누르면 바로 편집 메뉴 · 길게 누르면 선택돼요(그다음 빈 칸을 누르면 옮기기)
              <br />
              끌어서 옮기기(폰은 길게 누른 뒤) · 선택한 일정 아래 손잡이로 길이 조절 · 회색 이동을 누르면 이번만 바꾸기
            </p>
          </>
        )}
      </div>

      {/* 선택한 블록 도구 */}
      {selected && !sheet && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-rose-100 bg-white/95 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] font-sans shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
          <div className="mx-auto max-w-[480px] md:max-w-2xl">
            <p className="mb-2 truncate text-base">
              <span className="font-jua text-lg">{labelOf(selected)}</span> {WEEKDAY_LABEL[selected.weekday]} {shortTime(selected.startTime)}~{shortTime(selected.endTime)}
              <span className="text-sm text-stone-500"> · 빈 칸을 누르면 그리로 옮겨요</span>
            </p>
            {isHomeworkBlock(selected) && (
              <div className="mb-2 max-h-40 overflow-y-auto rounded-2xl bg-sky-50 p-2 font-jua">
                <p className="px-1 text-sm text-sky-700">✏️ {WEEKDAY_LABEL[selected.weekday]}요일 숙제</p>
                <HomeworkChecklist date={dateOf(selected.weekday)} hw={hw} size="small" />
              </div>
            )}
            {itemsOfBlock(items, selected.id).length > 0 && (
              <div className="mb-2 max-h-40 overflow-y-auto font-jua">
                <BlockItemsView items={itemsOfBlock(items, selected.id)} done={doneItemIds(selected, itemsOfBlock(items, selected.id))} />
                <button type="button" onClick={() => setItemsCopyOf(selected)} className="mt-1 min-h-11 px-1 font-sans text-base font-semibold text-rose-600 underline">
                  이 할 일을 다른 요일 같은 일정에 복사
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <ToolButton onClick={() => setSheet({ kind: 'edit', block: selected })}>고치기</ToolButton>
              <ToolButton onClick={() => setCopyOf(selected)}>요일 복사</ToolButton>
              <ToolButton onClick={() => setConfirmDelete(selected)} danger>
                삭제
              </ToolButton>
              <ToolButton onClick={() => setSelectedId(null)}>✕</ToolButton>
            </div>
          </div>
        </div>
      )}

      {sheet && current && (
        <BlockSheet
          mode={sheet}
          timetableId={current.id}
          blocks={blocks}
          categories={cats}
          activities={acts}
          homeworks={roster.kidHomeworks}
          initialItems={sheet.kind === 'edit' ? itemsOfBlock(items, sheet.block.id) : []}
          onSave={saveBlock}
          onDelete={(b) => setConfirmDelete(b)}
          onCopy={(b) => {
            setSheet(null);
            setCopyOf(b);
          }}
          onManageActivities={() => {
            setSheet(null);
            setManage('activities');
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {travelSheet && travelOwner && (
        <TravelSheet
          travel={travelSheet}
          owner={travelOwner}
          activity={acts.find((a) => a.id === travelOwner.activityId)}
          onSet={(m) => setTravelMinutes(travelSheet, m)}
          onClose={() => setTravelSheet(null)}
        />
      )}
      {manage && (
        <ManageSheet
          initialTab={manage}
          homeworkEdit={manageHw}
          currentId={current?.id ?? null}
          onOpenTimetable={(id) => {
            setPickedId(id);
            setSelectedId(null);
            setManage(null);
          }}
          onClose={() => {
            setManage(null);
            setManageHw(null);
          }}
        />
      )}
      {imageOpen && current && (
        <ImageSheet
          poster={{ name: current.name, memo: current.memo, range, blocks: grid, travel, travelEmoji: travelCat?.emoji ?? '🚶', legend, weekend: weekendList }}
          onClose={() => setImageOpen(false)}
        />
      )}
      {menuBlock && !sheet && !copyOf && !confirmDelete && (
        <BlockMenuSheet
          block={menuBlock}
          look={blockLook(menuBlock, acts, cats)}
          items={itemsOfBlock(items, menuBlock.id)}
          doneItemIds={doneItemIds(menuBlock, itemsOfBlock(items, menuBlock.id))}
          homeworks={activeHw}
          dueIds={dueIdsOn(dateOf(menuBlock.weekday))}
          memoOf={(h) => homeworkMemoOn(h, dateOf(menuBlock.weekday))}
          onToggleHomework={(h) => toggleBlockHomework(menuBlock, h)}
          onEditHomework={(h) => openHomeworkEdit(h.id)}
          onNewHomework={() => openHomeworkEdit('new')}
          autoHomework={autoRows(menuBlock)}
          onCheckHomework={(h) => hw.toggle(dateOf(menuBlock.weekday), h)}
          onCheckItem={(it) => {
            const h = it.homeworkId ? roster.kidHomeworks.find((x) => x.id === it.homeworkId) : undefined;
            if (h) hw.toggle(dateOf(menuBlock.weekday), h);
          }}
          onAddItem={(it) => {
            apply(blocks, '할 일을 넣었어요', [...items, it]);
          }}
          onChangeTime={(start, end) => {
            const p = canPlaceKid(blocks, menuBlock, menuBlock.weekday, start, end);
            if (!p.ok) return p.reason;
            apply(replaceBlock(blocks, { ...menuBlock, startTime: start, endTime: end }), '시간을 바꿨어요');
            setMenuId(null);
            return null;
          }}
          onCopy={() => setCopyOf(menuBlock)}
          onEdit={() => setSheet({ kind: 'edit', block: menuBlock })}
          onDelete={() => setConfirmDelete(menuBlock)}
          onClose={() => setMenuId(null)}
        />
      )}
      {quick && current && (
        <QuickAddSheet
          weekday={quick.weekday}
          start={quick.start}
          categories={cats}
          activities={acts}
          onPick={quickPick}
          onPickActivity={(a) => void quickActivity(a, false)}
          onCreateActivity={(a) => void quickActivity(a, true)}
          homeworks={activeHw}
          dueIds={dueIdsOn(dateOf(quick.weekday))}
          memoOf={(h) => homeworkMemoOn(h, dateOf(quick.weekday))}
          onCreateHomeworkBlock={quickHomework}
          onEditHomework={(h) => openHomeworkEdit(h.id)}
          onNewHomework={() => openHomeworkEdit('new')}
          onClose={() => setQuick(null)}
        />
      )}
      {weekendSheet && current && (
        <WeekendItemSheet
          timetableId={current.id}
          item={weekendSheet.item}
          existing={roster.kidWeekendItems}
          categories={cats}
          homeworks={activeHw}
          satDate={satDate}
          sunDate={sunDate}
          memoOf={(h, date) => homeworkMemoOn(h, date)}
          onSave={(i) => {
            void mutate({ upsert: { kidWeekendItems: [i] } }, weekendSheet.item ? '고쳤어요' : '넣었어요');
            setWeekendSheet(null);
          }}
          onDelete={(i) => {
            void mutate({ remove: { kidWeekendItems: [i] } }, '지웠어요');
            setWeekendSheet(null);
          }}
          onToggleHomework={toggleWeekendHomework}
          onEditHomework={(h) => openHomeworkEdit(h.id)}
          onNewHomework={() => openHomeworkEdit('new')}
          onClose={() => setWeekendSheet(null)}
        />
      )}
      {hwDate && <HomeworkDaySheet date={hwDate} hw={hw} onEdit={(h) => openHomeworkEdit(h.id)} onClose={() => setHwDate(null)} />}
      {copyOf && <CopySheet block={copyOf} label={labelOf(copyOf)} onCopy={(d) => doCopy(copyOf, d)} onClose={() => setCopyOf(null)} />}
      {itemsCopyOf && (
        <CopySheet
          block={itemsCopyOf}
          label={`${labelOf(itemsCopyOf)} 할 일 ${itemsOfBlock(items, itemsCopyOf.id).length}개`}
          title="할 일을 다른 요일에 복사"
          enabledDays={matchingBlocks(blocks, itemsCopyOf).map((b) => b.weekday)}
          note="시간·종류·이름이 같은 일정에만 복사돼요. 받는 일정의 기존 할 일은 이 목록으로 바뀌어요."
          action="할 일 복사"
          onCopy={(d) => doCopyItems(itemsCopyOf, d)}
          onClose={() => setItemsCopyOf(null)}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          title="일정을 지울까요?"
          body={`${labelOf(confirmDelete)} (${WEEKDAY_LABEL[confirmDelete.weekday]} ${shortTime(confirmDelete.startTime)}~${shortTime(confirmDelete.endTime)}) — [↶]로 되돌릴 수 있어요.`}
          confirmLabel="지우기"
          danger
          onConfirm={() => doDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

function RoundButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="h-11 w-11 shrink-0 rounded-full bg-white text-xl text-rose-500 shadow-sm active:bg-rose-50 disabled:text-stone-300"
    >
      {children}
    </button>
  );
}

function ToolButton({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 flex-1 rounded-full border-2 text-base font-semibold ${danger ? 'border-red-200 text-red-600 active:bg-red-50' : 'border-rose-200 text-rose-700 active:bg-rose-50'}`}
    >
      {children}
    </button>
  );
}
