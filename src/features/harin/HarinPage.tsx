// 하린 시간표 화면(docs/harin/PRODUCT·DESIGN·DECISIONS, 시안 harin_redesign_v3). 주소 #/harin.
// 첫 화면 = 주간 시간표: 머리줄(시간표 이름 ▾ · 이미지 저장 · ⚙️) → [주|하루] → 요일 머리글(숙제 N분 / 빈 N분) → 격자 → 주말 숙제 → 범례.
// 빈 칸 탭 = 새 일정 시트, 블록 탭 = 같은 시트의 고치기. 길게 눌러 끌기 = 이동, 선택한 블록 아래 손잡이 = 길이 조절.
// 숙제 체크는 하지 않는다(DECISIONS). PC(≥1024)는 오른쪽 300px 칸에 "이번 주 한눈에"와 "아직 시간 안 정한 숙제", 편집은 그 칸에서.
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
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
import { addDays } from '../../engine/dates.ts';
import {
  KID_WEEKDAYS,
  agendaWeekday,
  blockLook,
  buildTravelBlocks,
  canPlaceKid,
  clipChars,
  currentWeekDates,
  durationOf,
  findKidCategory,
  firstFreeStart,
  freeMinutes,
  homeworkMinutes,
  homeworkShort,
  itemsOfBlock,
  makeWeekendItem,
  mainTimetable,
  minutesLong,
  unplacedHomeworks,
  visibleRange,
  type TravelBlock,
} from '../../engine/harin/index.ts';
import { dropStart, grabOffset, snapMinutes } from '../../engine/timeRange.ts';
import type { KidActivityRow, KidBlockRow, KidHomeworkRow, KidTimetableRow } from '../../storage/rosterTypes.ts';
import { EntrySheet, type EntryMode, type EntryResult } from './EntrySheet.tsx';
import { HarinGrid, type GridBlock, type GridPreview } from './HarinGrid.tsx';
import { NameSheet, UnplacedSheet, WeekendSheet } from './HarinSheets.tsx';
import { ImageSheet } from './ImageSheet.tsx';
import { ManageSheet, type ManageTab } from './ManageSheet.tsx';
import type { DaySummary, LegendItem } from './HarinPoster.tsx';
import { TravelSheet } from './TravelSheet.tsx';
import { DayChips, DayList, ViewToggle, loadView, saveView, useSwipe, type DayRow, type HarinView } from './ViewParts.tsx';
import { WEEKEND_PC, WEEKEND_PHONE, WeekendBoard } from './WeekendBoard.tsx';
import { HARIN_COLORS, TRAVEL_BG, paletteOf, scaleFor, useHarinScale, type HarinScale } from './harinTheme.ts';
import { WEEKDAY_LABEL, newTimetable, replaceBlock, setTravel } from './harinModel.ts';
import { useHarinEditor } from './useHarinEditor.ts';
import { hiddenWeekendCount, weekendCards } from './weekendModel.ts';

type Drag = { kind: 'move' | 'resize'; id: string; offset: number };

export function HarinPage() {
  const { showToast } = useAppData();
  const { roster, mutate } = useRoster();
  const scale = useHarinScale();
  const pc = scale.size === 'pc';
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
  const today = todayStr();
  const todayWd = agendaWeekday(today);
  const [day, setDay] = useState<number>(todayWd);
  const { blocks, items, apply, undo, redo, canUndo, canRedo } = useHarinEditor(current?.id ?? null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [entry, setEntry] = useState<EntryMode | null>(null);
  const [travelSheet, setTravelSheet] = useState<TravelBlock | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<KidBlockRow | null>(null);
  const [manage, setManage] = useState<ManageTab | null>(null);
  const [manageHw, setManageHw] = useState<string | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [weekendOpen, setWeekendOpen] = useState(false);
  const [unplacedDay, setUnplacedDay] = useState<number | null>(null);
  const [nameSheet, setNameSheet] = useState<'new' | 'rename' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [preview, setPreview] = useState<GridPreview | null>(null);
  const justDragged = useRef(0);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }));

  const weekDays = currentWeekDates(today);
  /** 그 요일(1~5)의 이번 주 날짜 */
  const dateOf = (wd: number) => weekDays[wd - 1];
  const acts = roster.kidActivities;
  const cats = roster.kidCategories;
  const activeHw = roster.kidHomeworks.filter((h) => h.active);
  const hwById = (id: string | null) => (id ? roster.kidHomeworks.find((h) => h.id === id) : undefined);

  const travel = useMemo(() => buildTravelBlocks(blocks, acts, { start: 0, end: 24 * 60 }), [blocks, acts]);
  const range = visibleRange({ viewStart: current?.viewStart, viewEnd: current?.viewEnd }, [...blocks, ...travel]);
  /** 일정을 놓을 수 있는 범위(시간표 범위, 끝은 23:50까지 — DB가 24:00 끝을 받지 않는다) */
  const limit = { start: range.start, end: Math.min(range.end, 23 * 60 + 50) };
  const gridScale: HarinScale = view === 'day' ? { ...scaleFor(1280), ppm: Math.max(1.5, scale.ppm) } : scale;

  const gridBlocks: GridBlock[] = blocks.map((b) => {
    const look = blockLook(b, acts, cats);
    const cat = cats.find((c) => c.id === b.categoryId);
    const act = b.activityId ? acts.find((a) => a.id === b.activityId) : undefined;
    return {
      id: b.id,
      weekday: b.weekday,
      startTime: b.startTime,
      endTime: b.endTime,
      look,
      palette: paletteOf(cat, act),
      icon: act?.emoji ?? cat?.emoji ?? '',
      items: itemsOfBlock(items, b.id).map((i) => {
        const h = hwById(i.homeworkId);
        return { id: i.id, name: h ? homeworkShort(h) : clipChars(i.title, 4), minutes: i.minutes };
      }),
    };
  });

  // 요일 머리글 합계, 시간 안 정한 숙제
  const summaryOf = (wd: number): DaySummary => {
    const dayBlocks = blocks.filter((b) => b.weekday === wd);
    return { homeworkMinutes: homeworkMinutes(dayBlocks, items), freeMinutes: freeMinutes(dayBlocks, travel.filter((t) => t.weekday === wd)) };
  };
  const summaries = Object.fromEntries(KID_WEEKDAYS.map((wd) => [wd, summaryOf(wd)])) as Record<number, DaySummary>;
  const unplaced = Object.fromEntries(
    KID_WEEKDAYS.map((wd) => [wd, unplacedHomeworks({ weekday: wd, date: dateOf(wd), blocks, items, homeworks: roster.kidHomeworks })]),
  ) as Record<number, KidHomeworkRow[]>;

  const satDate = addDays(weekDays[4], 1);
  const sunDate = addDays(satDate, 1);
  const cards = current ? weekendCards({ timetableId: current.id, satDate, sunDate, items: roster.kidWeekendItems, homeworks: roster.kidHomeworks }) : [];
  const hiddenCount = current ? hiddenWeekendCount(roster.kidWeekendItems, current.id) : 0;

  const legend: LegendItem[] = (() => {
    const seen = new Map<string, LegendItem>();
    for (const g of gridBlocks) {
      const b = blocks.find((x) => x.id === g.id)!;
      const cat = cats.find((c) => c.id === b.categoryId);
      const act = b.activityId ? acts.find((a) => a.id === b.activityId) : undefined;
      const name = act?.isHome ? '집 수업' : cat?.isActivity ? '학원' : (cat?.name ?? '일정');
      if (!seen.has(name)) seen.set(name, { name, bg: g.palette.bg });
    }
    return [...seen.values(), ...(travel.length ? [{ name: '이동', bg: null }] : [])];
  })();

  const days = view === 'day' ? [day] : [...KID_WEEKDAYS];
  const swipe = useSwipe(
    (dir) => setDay((d) => Math.min(5, Math.max(1, d + dir))),
    () => drag !== null || Date.now() - justDragged.current < 600 || entry !== null,
  );
  useEffect(() => setSelectedId(null), [view]);
  const selected = blocks.find((b) => b.id === selectedId) ?? null;

  // ---------- 조작 ----------
  const tryMove = (b: KidBlockRow, weekday: number, start: string, end?: string) => {
    const p = canPlaceKid(blocks, b, weekday, start, end, limit);
    if (!p.ok) {
      showToast(`놓을 수 없어요: ${p.reason}`);
      return false;
    }
    const e = end ?? fromMinutes(toMinutes(start) + durationOf(b));
    apply(replaceBlock(blocks, { ...b, weekday, startTime: start, endTime: e }));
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
    setEntry({ kind: 'new', weekday, start });
  };
  /** 짧게 누르기 = 고치기 시트(길게 누르기 = 이동은 끌기 센서가 맡는다) */
  const onBlock = (id: string) => {
    if (Date.now() - justDragged.current < 400) return;
    const b = blocks.find((x) => x.id === id);
    if (!b) return;
    setSelectedId(null);
    setEntry({ kind: 'edit', block: b });
  };
  const saveEntry = (r: EntryResult) => {
    apply(r.blocks, r.message, r.items);
    setEntry(null);
    setSelectedId(null);
    if (entry && entry.kind === 'new' && view === 'day') setDay(entry.weekday);
  };
  const doDelete = (b: KidBlockRow) => {
    apply(
      blocks.filter((x) => x.id !== b.id),
      '지웠어요 (되돌리기 가능)',
    );
    setConfirmDelete(null);
    setEntry(null);
    setSelectedId(null);
  };
  const setTravelMinutes = (t: TravelBlock, minutes: number | null) => {
    const owner = blocks.find((b) => b.id === t.ownerId);
    if (!owner) return;
    apply(replaceBlock(blocks, setTravel(owner, t.side, minutes)), minutes === 0 ? '이번만 이동 없음' : '이동 시간을 바꿨어요');
    setTravelSheet(null);
  };
  const openHomeworkEdit = (id: string) => {
    setManageHw(id);
    setManage('homeworks');
  };
  /** 시간 안 정한 숙제 → 그날 첫 빈 시간으로 새 일정 시트 */
  const pickUnplaced = (h: KidHomeworkRow, weekday: number) => {
    const dayBlocks = blocks.filter((b) => b.weekday === weekday);
    const s = firstFreeStart(dayBlocks, travel.filter((t) => t.weekday === weekday), range, h.minutes ?? 20) ?? range.start;
    setUnplacedDay(null);
    setEntry({ kind: 'new', weekday, start: fromMinutes(s), homeworkIds: [h.id] });
  };
  const toggleWeekendHomework = (h: KidHomeworkRow, d: 6 | 7) => {
    if (!current) return;
    const ex = roster.kidWeekendItems.find((i) => i.timetableId === current.id && i.day === d && i.homeworkId === h.id);
    if (ex) return void mutate({ remove: { kidWeekendItems: [ex] } }, '');
    const cat = findKidCategory(cats, '숙제') ?? cats.find((c) => !c.isTravel && !c.isActivity);
    if (!cat) return;
    const it = makeWeekendItem(roster.kidWeekendItems, { timetableId: current.id, day: d, category: cat, title: h.name, minutes: h.minutes, homeworkId: h.id });
    if (it) void mutate({ upsert: { kidWeekendItems: [it] } }, '');
  };

  // ---------- 끌기 ----------
  const collision: CollisionDetection = (args) => {
    const hit = pointerWithin(args).find((h) => String(h.id).startsWith('cell:'));
    return hit ? [hit] : [];
  };
  const moveTarget = (overId: string | undefined, b: KidBlockRow, offset: number) => {
    if (!overId?.startsWith('cell:')) return null;
    const [wd, t] = overId.slice(5).split('|');
    const s = dropStart(toMinutes(t), offset, durationOf(b), limit.start, limit.end);
    return { weekday: Number(wd), start: fromMinutes(s) };
  };
  const resizeEnd = (b: KidBlockRow, dy: number) => {
    const e = snapMinutes(toMinutes(b.endTime) + dy / gridScale.ppm);
    return fromMinutes(Math.max(toMinutes(b.startTime) + 10, Math.min(limit.end, e)));
  };
  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    if (id.startsWith('hw:')) return;
    const [kind, bid] = id.split(':') as ['block' | 'resize', string];
    const b = blocks.find((x) => x.id === bid);
    if (!b) return;
    const ev = e.activatorEvent as MouseEvent | TouchEvent;
    const touch = 'touches' in ev;
    let offset = 0;
    if (kind === 'block') {
      const el = document.querySelector(`[data-harin-block="${bid}"]`);
      const y = touch ? (ev.touches[0]?.clientY ?? 0) : ev.clientY;
      if (el) {
        const r = el.getBoundingClientRect();
        offset = grabOffset(y, r.top, r.height, durationOf(b));
      }
    }
    if (touch && navigator.vibrate) navigator.vibrate(30);
    setDrag({ kind: kind === 'resize' ? 'resize' : 'move', id: bid, offset });
    setSelectedId(bid);
  };
  const onDragMove = (e: DragMoveEvent) => {
    if (!drag) return;
    const b = blocks.find((x) => x.id === drag.id);
    if (!b) return;
    if (drag.kind === 'resize') {
      const end = resizeEnd(b, e.delta.y);
      setPreview({ weekday: b.weekday, startTime: b.startTime, endTime: end, ok: canPlaceKid(blocks, b, b.weekday, b.startTime, end, limit).ok });
      return;
    }
    const t = moveTarget(e.over ? String(e.over.id) : undefined, b, drag.offset);
    setPreview(
      t ? { weekday: t.weekday, startTime: t.start, endTime: fromMinutes(toMinutes(t.start) + durationOf(b)), ok: canPlaceKid(blocks, b, t.weekday, t.start, undefined, limit).ok } : null,
    );
  };
  const endDrag = () => {
    setDrag(null);
    setPreview(null);
    justDragged.current = Date.now();
  };
  const onDragEnd = (e: DragEndEvent) => {
    const aid = String(e.active.id);
    if (aid.startsWith('hw:')) {
      // 시간 안 정한 숙제 칩을 빈 칸에 놓기 → 그 시간으로 새 일정 시트
      const hid = aid.split(':')[1];
      const over = e.over ? String(e.over.id) : '';
      if (over.startsWith('cell:')) {
        const [wd, t] = over.slice(5).split('|');
        setEntry({ kind: 'new', weekday: Number(wd), start: t, homeworkIds: [hid] });
      }
      return;
    }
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
    const t = moveTarget(e.over ? String(e.over.id) : undefined, b, cur.offset);
    if (!t || (t.weekday === b.weekday && t.start === b.startTime)) return;
    if (tryMove(b, t.weekday, t.start)) {
      showToast(`${WEEKDAY_LABEL[t.weekday]} ${shortTime(t.start)}로 옮겼어요`);
      setSelectedId(null);
    }
  };

  // ---------- 요일 머리글 ----------
  const header = (wd: number) => {
    const s = summaries[wd];
    const u = unplaced[wd]?.length ?? 0;
    const fmt = (m: number) => (pc ? minutesLong(m) : `${m}분`);
    return (
      <div style={{ fontSize: scale.font.summary, color: HARIN_COLORS.ink3, lineHeight: 1.25, marginTop: 1 }}>
        <div>
          숙제 <b style={{ color: HARIN_COLORS.studyInk }}>{fmt(s.homeworkMinutes)}</b>
        </div>
        <div>
          빈 <b style={{ color: HARIN_COLORS.freeInk }}>{fmt(s.freeMinutes)}</b>
        </div>
        {u > 0 && !pc && (
          <button
            type="button"
            onClick={() => setUnplacedDay(wd)}
            aria-label={`${WEEKDAY_LABEL[wd]}요일 시간 안 정한 숙제 ${u}개`}
            className="mt-0.5 min-h-[22px] rounded-full px-1.5 font-bold"
            style={{ background: '#FFF0C4', color: HARIN_COLORS.studyInk, fontSize: scale.font.summary - 0.5 }}
          >
            미배치 {u}
          </button>
        )}
      </div>
    );
  };

  // 하루 보기 목록
  const dayRows: DayRow[] = [
    ...blocks
      .filter((b) => b.weekday === day)
      .map((b) => ({
        key: b.id,
        travel: false,
        startTime: b.startTime,
        endTime: b.endTime,
        name: blockLook(b, acts, cats).name,
        place: blockLook(b, acts, cats).place,
        homeworks: itemsOfBlock(items, b.id).map((i) => ({ name: i.title, minutes: i.minutes })),
      })),
    ...travel.filter((t) => t.weekday === day).map((t) => ({ key: `${t.ownerId}-${t.side}`, travel: true, startTime: t.startTime, endTime: t.endTime, name: '이동', place: null, homeworks: [] })),
  ].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

  const travelOwner = travelSheet ? blocks.find((b) => b.id === travelSheet.ownerId) : undefined;
  const unplacedCount = KID_WEEKDAYS.reduce((n, wd) => n + unplaced[wd].length, 0);

  const entryForm = entry && current && (
    <EntrySheet
      key={entry.kind === 'edit' ? entry.block.id : `${entry.weekday}-${entry.start}-${(entry.homeworkIds ?? []).join(',')}`}
      mode={entry}
      timetableId={current.id}
      blocks={blocks}
      items={items}
      categories={cats}
      activities={acts}
      homeworks={activeHw}
      range={limit}
      dateOf={dateOf}
      variant={pc ? 'panel' : 'sheet'}
      onSave={saveEntry}
      onDelete={(b) => setConfirmDelete(b)}
      onNewHomework={() => openHomeworkEdit('new')}
      onCreateActivity={(a: KidActivityRow) => void mutate({ upsert: { kidActivities: [a] } }, '학원을 만들었어요')}
      onClose={() => setEntry(null)}
    />
  );

  const menuItem = 'min-h-11 w-full rounded-xl px-3 text-left text-[15px]';

  return (
    <div className="min-h-dvh font-sans" style={{ background: HARIN_COLORS.bg, color: HARIN_COLORS.ink }}>
      <div className={`mx-auto w-full pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] ${pc ? 'max-w-[1280px] px-6' : 'max-w-[480px] px-2.5 md:max-w-4xl md:px-4'}`}>
        <header className="mb-2.5 flex items-center gap-2">
          <button type="button" aria-label="공부방으로" onClick={() => navigate('/home')} className="flex h-11 w-9 shrink-0 items-center justify-center text-2xl" style={{ color: HARIN_COLORS.ink2 }}>
            ‹
          </button>
          {current ? (
            <div className="relative min-w-0 flex-1">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                className="flex min-h-11 max-w-full items-center gap-1 text-left font-jua text-[18px] md:text-[22px]"
                style={{ color: HARIN_COLORS.accent }}
              >
                <span className="truncate">{current.name}</span>
                <small className="shrink-0 text-sm" style={{ color: HARIN_COLORS.ink3 }}>
                  ▾
                </small>
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <ul role="menu" className="absolute top-12 left-0 z-50 w-64 rounded-2xl border bg-white p-1.5 shadow-xl" style={{ borderColor: HARIN_COLORS.line }}>
                    {timetables.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setPickedId(t.id);
                            setSelectedId(null);
                            setEntry(null);
                            setMenuOpen(false);
                          }}
                          className={`${menuItem} flex items-center gap-1.5 ${t.id === current.id ? 'font-bold' : ''}`}
                          style={t.id === current.id ? { background: HARIN_COLORS.accentSoft } : undefined}
                        >
                          {t.isMain ? '★ ' : ''}
                          <span className="truncate">{t.name}</span>
                        </button>
                      </li>
                    ))}
                    <li>
                      <button type="button" role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); setNameSheet('rename'); }}>
                        이름 고치기
                      </button>
                    </li>
                    <li>
                      <button type="button" role="menuitem" className={menuItem} onClick={() => { setMenuOpen(false); setNameSheet('new'); }}>
                        ＋ 새 시간표 만들기
                      </button>
                    </li>
                    <li>
                      <button type="button" role="menuitem" className={menuItem} style={{ color: HARIN_COLORS.ink2 }} onClick={() => { setMenuOpen(false); setManage('timetables'); }}>
                        시간표 관리…
                      </button>
                    </li>
                  </ul>
                </>
              )}
            </div>
          ) : (
            <span className="flex-1" />
          )}
          {current && (
            <>
              <button type="button" onClick={() => setImageOpen(true)} className="flex h-9 shrink-0 items-center rounded-full border bg-white px-2.5 text-[12.5px] font-semibold" style={{ borderColor: HARIN_COLORS.line, color: HARIN_COLORS.ink2 }}>
                🖼️ 이미지 저장
              </button>
              <button type="button" aria-label="설정(시간표·학원·숙제·시간 범위)" onClick={() => setManage('timetables')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-white text-[15px]" style={{ borderColor: HARIN_COLORS.line }}>
                ⚙️
              </button>
            </>
          )}
        </header>

        {!current ? (
          <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
            <p className="mb-4 text-xl">아직 시간표가 없어요</p>
            <button type="button" onClick={() => setNameSheet('new')} className="h-12 rounded-full px-6 text-lg font-bold text-white" style={{ background: HARIN_COLORS.accent }}>
              시간표 만들기
            </button>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onDragCancel={endDrag}>
            <div className={pc ? 'grid grid-cols-[minmax(0,1fr)_300px] items-start gap-5' : ''}>
              <div className="min-w-0">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ViewToggle view={view} onChange={setView} />
                    <button type="button" aria-label="되돌리기" disabled={!canUndo} onClick={undo} className="h-9 w-9 rounded-full border bg-white text-lg disabled:opacity-30" style={{ borderColor: HARIN_COLORS.line, color: HARIN_COLORS.ink2 }}>
                      ↶
                    </button>
                    <button type="button" aria-label="다시 실행" disabled={!canRedo} onClick={redo} className="h-9 w-9 rounded-full border bg-white text-lg disabled:opacity-30" style={{ borderColor: HARIN_COLORS.line, color: HARIN_COLORS.ink2 }}>
                      ↷
                    </button>
                  </div>
                  <span className="text-[12px]" style={{ color: HARIN_COLORS.ink3 }}>
                    빈 칸을 눌러 일정 추가
                  </span>
                </div>
                {view === 'day' && <DayChips day={day} todayWd={todayWd} onChange={setDay} />}

                <div className={view === 'day' ? 'md:flex md:items-start md:gap-4' : ''} {...(view === 'day' ? swipe : {})}>
                  <div className={view === 'day' ? 'md:min-w-0 md:flex-1' : ''}>
                    <HarinGrid
                      days={days}
                      range={range}
                      blocks={gridBlocks}
                      travel={travel}
                      scale={gridScale}
                      editable
                      selectedId={selectedId}
                      draggingId={drag?.kind === 'move' ? drag.id : null}
                      preview={preview}
                      todayWeekday={todayWd === new Date().getDay() ? todayWd : undefined}
                      onCell={onCell}
                      onBlock={onBlock}
                      onTravel={setTravelSheet}
                      header={view === 'week' ? header : undefined}
                    />
                  </div>
                  {view === 'day' && (
                    <div className="mt-4 md:mt-0 md:w-72 md:shrink-0">
                      <DayList rows={dayRows} weekday={day} isToday={day === todayWd && todayWd === new Date().getDay()} />
                    </div>
                  )}
                </div>

                {view === 'week' && <WeekendBoard cards={cards} sizes={pc ? WEEKEND_PC : WEEKEND_PHONE} onOpen={() => setWeekendOpen(true)} hiddenCount={hiddenCount} />}
                {!pc && <Legend legend={legend} />}
              </div>

              {pc && (
                <aside aria-label="이번 주 한눈에" className="sticky top-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border bg-white p-[18px]" style={{ borderColor: HARIN_COLORS.line }}>
                  {entryForm ?? (
                    <>
                      <h4 className="mb-2.5 text-[15px] font-bold">이번 주 한눈에</h4>
                      {KID_WEEKDAYS.map((wd) => (
                        <div key={wd} className="flex justify-between border-b py-[7px] text-[13.5px]" style={{ borderColor: HARIN_COLORS.line2 }}>
                          <span>{WEEKDAY_LABEL[wd]}요일</span>
                          <span>
                            숙제 <b>{minutesLong(summaries[wd].homeworkMinutes)}</b> · 빈 <b style={{ color: HARIN_COLORS.freeInk }}>{minutesLong(summaries[wd].freeMinutes)}</b>
                          </span>
                        </div>
                      ))}
                      <div className="mt-4">
                        <h4 className="mb-2 text-[15px] font-bold">아직 시간 안 정한 숙제</h4>
                        {unplacedCount === 0 ? (
                          <p className="text-[13px]" style={{ color: HARIN_COLORS.ink3 }}>
                            모두 시간표에 들어갔어요 ✓
                          </p>
                        ) : (
                          KID_WEEKDAYS.filter((wd) => unplaced[wd].length > 0).map((wd) => (
                            <div key={wd} className="mb-2">
                              <div className="mb-1 text-[12px] font-bold" style={{ color: HARIN_COLORS.ink3 }}>
                                {WEEKDAY_LABEL[wd]}요일
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {unplaced[wd].map((h) => (
                                  <UnplacedChip key={h.id} h={h} weekday={wd} onClick={() => pickUnplaced(h, wd)} />
                                ))}
                              </div>
                            </div>
                          ))
                        )}
                        <p className="mt-2 text-[12.5px] leading-snug" style={{ color: HARIN_COLORS.ink3 }}>
                          끌어서 시간표 빈 칸에 놓으면 그 시간에 넣는 칸이 열려요.
                        </p>
                      </div>
                      <Legend legend={legend} />
                    </>
                  )}
                </aside>
              )}
            </div>
          </DndContext>
        )}
      </div>

      {/* 선택한 블록(길게 눌러 집어 든 상태) */}
      {selected && !entry && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.06)]" style={{ borderColor: HARIN_COLORS.line }}>
          <div className="mx-auto flex max-w-[480px] items-center gap-2 md:max-w-2xl">
            <p className="min-w-0 flex-1 truncate text-[14px]">
              <b>{blockLook(selected, acts, cats).name}</b> {WEEKDAY_LABEL[selected.weekday]} {shortTime(selected.startTime)}~{shortTime(selected.endTime)}
              <span style={{ color: HARIN_COLORS.ink3 }}> · 빈 칸을 누르면 그리로 옮겨요</span>
            </p>
            <button type="button" onClick={() => setEntry({ kind: 'edit', block: selected })} className="h-11 shrink-0 rounded-full border px-4 text-[14px] font-semibold" style={{ borderColor: HARIN_COLORS.line }}>
              고치기
            </button>
            <button type="button" aria-label="선택 풀기" onClick={() => setSelectedId(null)} className="h-11 w-11 shrink-0 rounded-full border text-lg" style={{ borderColor: HARIN_COLORS.line }}>
              ✕
            </button>
          </div>
        </div>
      )}

      {!pc && entryForm}
      {travelSheet && travelOwner && (
        <TravelSheet travel={travelSheet} owner={travelOwner} activity={acts.find((a) => a.id === travelOwner.activityId)} onSet={(m) => setTravelMinutes(travelSheet, m)} onClose={() => setTravelSheet(null)} />
      )}
      {weekendOpen && <WeekendSheet cards={cards} homeworks={activeHw} hiddenCount={hiddenCount} onToggle={toggleWeekendHomework} onNewHomework={() => openHomeworkEdit('new')} onClose={() => setWeekendOpen(false)} />}
      {unplacedDay !== null && <UnplacedSheet weekday={unplacedDay} list={unplaced[unplacedDay] ?? []} onPick={(h) => pickUnplaced(h, unplacedDay)} onClose={() => setUnplacedDay(null)} />}
      {nameSheet && (
        <NameSheet
          title={nameSheet === 'new' ? '새 시간표' : '시간표 이름 고치기'}
          initial={nameSheet === 'rename' ? (current?.name ?? '') : ''}
          onSave={async (name) => {
            if (nameSheet === 'rename' && current) {
              await mutate({ upsert: { kidTimetables: [{ ...current, name } satisfies KidTimetableRow] } }, '이름을 바꿨어요');
            } else {
              const t = newTimetable(timetables, name);
              if (await mutate({ upsert: { kidTimetables: [t] } }, '새 시간표를 만들었어요')) setPickedId(t.id);
            }
            setNameSheet(null);
          }}
          onClose={() => setNameSheet(null)}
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
            setEntry(null);
            setManage(null);
          }}
          onClose={() => {
            setManage(null);
            setManageHw(null);
          }}
        />
      )}
      {imageOpen && current && <ImageSheet poster={{ name: current.name, memo: current.memo, range, blocks: gridBlocks, travel, legend, summaries, weekend: cards }} onClose={() => setImageOpen(false)} />}
      {confirmDelete && (
        <ConfirmDialog
          title="일정을 지울까요?"
          body={`${blockLook(confirmDelete, acts, cats).name} (${WEEKDAY_LABEL[confirmDelete.weekday]} ${shortTime(confirmDelete.startTime)}~${shortTime(confirmDelete.endTime)}) — [↶]로 되돌릴 수 있어요.`}
          confirmLabel="지우기"
          danger
          onConfirm={() => doDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

function Legend({ legend }: { legend: LegendItem[] }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-x-2.5 gap-y-1.5 text-[11.5px]" style={{ color: HARIN_COLORS.ink2 }}>
      {legend.map((l) => (
        <span key={l.name} className="inline-flex items-center gap-1">
          <i className="inline-block h-3 w-3 rounded" style={{ background: l.bg ?? TRAVEL_BG }} />
          {l.name}
        </span>
      ))}
      <span style={{ color: HARIN_COLORS.ink3 }}>숙제 옆 숫자 = 분</span>
    </div>
  );
}

/** 시간 안 정한 숙제 칩: 누르면 시트, 끌어서 빈 칸에 놓으면 그 시간으로 시트 */
function UnplacedChip({ h, weekday, onClick }: { h: KidHomeworkRow; weekday: number; onClick: () => void }) {
  const d = useDraggable({ id: `hw:${h.id}:${weekday}` });
  const t = d.transform;
  return (
    <button
      ref={d.setNodeRef}
      type="button"
      onClick={onClick}
      {...d.listeners}
      {...d.attributes}
      className="inline-flex min-h-8 items-center gap-1 rounded-full border px-3 text-[13px] font-semibold"
      style={{
        background: '#FFF0C4',
        color: HARIN_COLORS.studyInk,
        borderColor: '#E7C969',
        transform: t ? `translate3d(${t.x}px, ${t.y}px, 0)` : undefined,
        position: 'relative',
        zIndex: t ? 60 : undefined,
        touchAction: 'none',
      }}
    >
      {h.name}
      {h.minutes ? <span className="text-[11.5px] font-medium opacity-75">{h.minutes}분</span> : null}
    </button>
  );
}
