// 설정 → 숙제 목록(검색 · 길게 눌러 순서 바꾸기) / 숙제 고치기(시안 v4 ①).
import { DndContext, MouseSensor, TouchSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useRef, useState } from 'react';
import { useRoster } from '../../../app/RosterContext.tsx';
import { ConfirmDialog } from '../../../components/ui.tsx';
import { HOMEWORK_SHORT_MAX, HOMEWORK_SUBJECTS, charCount, clipChars, findKidCategory, homeworkShort, mainTimetable, subjectOf } from '../../../engine/harin/index.ts';
import { newId, type KidHomeworkRow, type KidSubject } from '../../../storage/rosterTypes.ts';
import { HARIN_COLORS as C, paletteOf } from '../harinTheme.ts';
import { homeworkPlaces } from '../harinModel.ts';
import { BlockPreview } from './BlockPreview.tsx';
import { IconSheet } from './IconSheet.tsx';
import { AddButton, Card, DangerZone, Dot, Field, Group, NavBar, Row, Stepper, Switch, TextInput, Tile } from './SettingsUI.tsx';
import type { Nav } from './types.ts';

/** 과목 색 점 */
export const SUBJECT_DOT: Record<KidSubject, string> = { korean: '#D46A6A', english: '#4F86C6', math: '#E0A21B', reading: '#5FA36B', other: '#9A9088' };
const QUICK_MINUTES = [10, 20, 30, 40, 60];
const NONE = '시간표에 없음';

export function HomeworkList({ nav }: { nav: Nav }) {
  const { roster, mutate } = useRoster();
  const list = [...roster.kidHomeworks].sort((a, b) => a.sort - b.sort);
  const [query, setQuery] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const justDragged = useRef(0);
  const mainId = mainTimetable(roster.kidTimetables)?.id ?? null;
  const placesOf = (id: string) => homeworkPlaces({ homeworkId: id, timetableId: mainId, blocks: roster.kidBlocks, items: roster.kidBlockItems, activities: roster.kidActivities, categories: roster.kidCategories, weekend: roster.kidWeekendItems });
  const q = query.trim();
  const shown = q ? list.filter((h) => h.name.includes(q) || (h.shortName ?? '').includes(q)) : list;
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 6 } }));

  /** 순서 바꾸기: 줄을 길게 눌러(마우스는 끌어서) 다른 줄 자리에 놓는다. 순서 값을 1,2,3…으로 다시 매긴다 */
  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    justDragged.current = Date.now();
    const from = list.findIndex((h) => h.id === String(e.active.id));
    const to = e.over ? list.findIndex((h) => h.id === String(e.over!.id)) : -1;
    if (from < 0 || to < 0 || from === to) return;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const changed = next.map((h, k) => ({ ...h, sort: k + 1 })).filter((h) => h.sort !== list.find((x) => x.id === h.id)?.sort);
    if (changed.length) void mutate({ upsert: { kidHomeworks: changed } }, '');
  };

  return (
    <>
      <NavBar title="숙제" onBack={nav.back} />
      <div className="mb-2.5 flex h-[42px] items-center gap-2 rounded-xl border bg-white px-3" style={{ borderColor: C.line }}>
        <span aria-hidden>🔍</span>
        <input aria-label="숙제 이름 찾기" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="숙제 이름 찾기" className="min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-[#9A9088]" />
      </div>
      {shown.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={(e) => setDragId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
          <Card>
            {shown.map((h) => (
              <HwRow key={h.id} h={h} places={placesOf(h.id)} dragging={dragId === h.id} reorder={!q} onOpen={() => Date.now() - justDragged.current > 400 && nav.go({ k: 'hw', id: h.id })} />
            ))}
          </Card>
        </DndContext>
      )}
      {q && shown.length === 0 && (
        <p className="py-3 text-center text-[14px]" style={{ color: C.ink3 }}>
          찾는 숙제가 없어요
        </p>
      )}
      <AddButton onClick={() => nav.go({ k: 'hw', id: 'new' })}>＋ 숙제 추가</AddButton>
    </>
  );
}

function HwRow({ h, places, dragging, reorder, onOpen }: { h: KidHomeworkRow; places: string; dragging: boolean; reorder: boolean; onOpen: () => void }) {
  const drag = useDraggable({ id: h.id, disabled: !reorder });
  const drop = useDroppable({ id: h.id });
  const t = drag.transform;
  const none = places === NONE;
  return (
    <div
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      {...drag.listeners}
      {...drag.attributes}
      style={{ transform: t ? `translate3d(${t.x}px, ${t.y}px, 0)` : undefined, position: 'relative', zIndex: dragging ? 20 : undefined, background: drop.isOver && !dragging ? C.accentSoft : '#fff', boxShadow: dragging ? '0 8px 20px rgba(0,0,0,.18)' : undefined, touchAction: 'manipulation' }}
    >
      <Row lead={<Dot color={SUBJECT_DOT[h.subject]} />} title={h.name} sub={[h.minutes ? `${h.minutes}분` : '', places].filter(Boolean).join(' · ')} dim={none || !h.active} onClick={onOpen} />
    </div>
  );
}

export function HomeworkEdit({ id, nav }: { id: string; nav: Nav }) {
  const { roster, mutate } = useRoster();
  const list = [...roster.kidHomeworks].sort((a, b) => a.sort - b.sort);
  const isNew = id === 'new';
  const found = list.find((h) => h.id === id);
  const [d, setD] = useState<KidHomeworkRow>(() => found ?? { id: newId(), name: '', subject: 'other', emoji: subjectOf('other').emoji, minutes: null, memo: null, active: true, weekdays: [], specificDates: [], dayMemos: {}, activityId: null, sort: list.reduce((m, h) => Math.max(m, h.sort), 0) + 1, shortName: null });
  const [iconOpen, setIconOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const studyCat = findKidCategory(roster.kidCategories, '숙제');
  const acts = [...roster.kidActivities].sort((a, b) => a.sort - b.sort);
  const pickSubject = (subject: KidSubject) => {
    // 아이콘을 직접 바꾸지 않았다면(지금 과목의 기본 아이콘) 새 과목의 기본 아이콘으로 따라간다
    const follow = !d.emoji || d.emoji === subjectOf(d.subject).emoji;
    setD({ ...d, subject, emoji: follow ? subjectOf(subject).emoji : d.emoji });
  };
  const chip = (on: boolean) => ({ className: 'min-h-9 rounded-full border px-3 text-[14px] font-semibold', style: on ? { background: C.ink, color: '#fff', borderColor: C.ink } : { borderColor: C.line, color: C.ink2, background: '#fff' } });
  const m = d.minutes;

  return (
    <>
      <NavBar
        title={isNew ? '새 숙제' : d.name || '숙제'}
        onBack={nav.back}
        saveDisabled={!d.name.trim()}
        onSave={() => {
          void mutate({ upsert: { kidHomeworks: [{ ...d, name: d.name.trim(), memo: d.memo?.trim() || null }] } }, isNew ? '숙제를 넣었어요' : '저장했어요');
          nav.back();
        }}
      />
      <BlockPreview name="도서관" icon={studyCat?.emoji ?? '✏️'} palette={paletteOf(studyCat)} items={[{ name: d.name, shortName: d.shortName, minutes: d.minutes }]} />
      <Group>이름</Group>
      <Card>
        <Field label="숙제 이름">
          <TextInput label="숙제 이름" value={d.name} onChange={(name) => setD({ ...d, name })} maxLength={40} placeholder="예: 수학 기탄 풀이 C단계" autoFocus={isNew} />
        </Field>
        <Field label="칸에 보일 이름" hint={`${charCount(d.shortName ?? '')}/${HOMEWORK_SHORT_MAX}자`}>
          <TextInput label="칸에 보일 이름" value={d.shortName ?? ''} onChange={(v) => setD({ ...d, shortName: clipChars(v, HOMEWORK_SHORT_MAX) || null })} maxLength={HOMEWORK_SHORT_MAX} placeholder={homeworkShort({ name: d.name || '수학기탄', shortName: null })} />
        </Field>
        <Field label="과목">
          <div className="flex flex-wrap gap-1.5">
            {HOMEWORK_SUBJECTS.map((s) => (
              <button key={s.id} type="button" aria-pressed={d.subject === s.id} onClick={() => pickSubject(s.id)} {...chip(d.subject === s.id)}>
                <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: SUBJECT_DOT[s.id] }} />
                {s.label}
              </button>
            ))}
          </div>
        </Field>
      </Card>
      <Group>모양</Group>
      <Card>
        <Row lead={<Tile bg="#FFF0C4">{d.emoji}</Tile>} title="아이콘" sub="숙제 목록에 보여요" value="바꾸기" onClick={() => setIconOpen(true)} />
      </Card>
      <Group>예상 시간</Group>
      <Card>
        <div className="flex flex-wrap gap-1.5 px-3.5 pt-3">
          {QUICK_MINUTES.map((q) => (
            <button key={q} type="button" aria-pressed={m === q} onClick={() => setD({ ...d, minutes: q })} {...chip(m === q)}>
              {q}분
            </button>
          ))}
        </div>
        <Row title="직접 정하기" chevron={false}>
          <Stepper label="예상 시간" value={m ? `${m}분` : '없음'} onMinus={() => setD({ ...d, minutes: m && m > 5 ? m - 5 : null })} onPlus={() => setD({ ...d, minutes: Math.min(300, (m ?? 0) + 5) })} minusDisabled={!m} />
        </Row>
      </Card>
      {acts.length > 0 && (
        <>
          <Group>연결 학원 (선택)</Group>
          <Card>
            <div className="flex flex-wrap gap-1.5 px-3.5 py-3">
              <button type="button" aria-pressed={!d.activityId} onClick={() => setD({ ...d, activityId: null })} {...chip(!d.activityId)}>
                없음
              </button>
              {acts.map((a) => (
                <button key={a.id} type="button" aria-pressed={d.activityId === a.id} onClick={() => setD({ ...d, activityId: a.id })} {...chip(d.activityId === a.id)}>
                  {a.emoji} {a.name}
                </button>
              ))}
            </div>
          </Card>
        </>
      )}
      <Group>메모</Group>
      <Card>
        <Field label="메모 (선택)">
          <TextInput label="메모" value={d.memo ?? ''} onChange={(memo) => setD({ ...d, memo: memo || null })} maxLength={200} />
        </Field>
        <Row title="사용 중" sub="끄면 시간표에서 숙제를 고를 때 안 보여요">
          <Switch label="사용 중" on={d.active} onChange={(active) => setD({ ...d, active })} />
        </Row>
      </Card>
      {!isNew && <DangerZone label="이 숙제 지우기" onClick={() => setConfirmDel(true)} />}
      {iconOpen && <IconSheet value={d.emoji} firstGroup={d.subject === 'other' ? 'home' : d.subject === 'reading' ? 'korean' : d.subject} onPick={(emoji) => { setD({ ...d, emoji }); setIconOpen(false); }} onClose={() => setIconOpen(false)} />}
      {confirmDel && (
        <ConfirmDialog
          title={`"${d.name}"을 지울까요?`}
          body="숙제 목록에서 지워요. 시간표 칸에 들어 있던 곳에는 이름만 남아요."
          confirmLabel="지우기"
          danger
          onConfirm={() => {
            if (found) void mutate({ remove: { kidHomeworks: [found] } }, '지웠어요');
            setConfirmDel(false);
            nav.back();
          }}
          onCancel={() => setConfirmDel(false)}
        />
      )}
    </>
  );
}
