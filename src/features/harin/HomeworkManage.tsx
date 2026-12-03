// 관리 → [숙제] 탭(SPEC_harin 15.1): 숙제 목록 + 추가·고치기. 학원 목록처럼 한 번 등록해 두는 곳.
import { DndContext, MouseSensor, TouchSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useRef, useState } from 'react';
import { useRoster } from '../../app/RosterContext.tsx';
import { Button, ConfirmDialog, Field, inputClass } from '../../components/ui.tsx';
import { HOMEWORK_SHORT_MAX, HOMEWORK_SUBJECTS, charCount, clipChars, homeworkShort, mainTimetable, subjectOf } from '../../engine/harin/index.ts';
import { newId, type KidHomeworkRow, type KidSubject } from '../../storage/rosterTypes.ts';
import { EmojiField } from './KidFields.tsx';
import { homeworkPlaces } from './harinModel.ts';

/** 예상 시간 빠른 선택 칩(분) */
const QUICK_MINUTES = [10, 20, 30, 40, 60];

export function HomeworksTab({ initialEdit = null, onEditDone }: { initialEdit?: string | null; onEditDone?: () => void }) {
  const { roster, mutate } = useRoster();
  const list = [...roster.kidHomeworks].sort((a, b) => a.sort - b.sort);
  const acts = [...roster.kidActivities].sort((a, b) => a.sort - b.sort);
  const [edit, setEditState] = useState<KidHomeworkRow | null>(() =>
    initialEdit === 'new' ? null : (roster.kidHomeworks.find((h) => h.id === initialEdit) ?? null),
  );
  /** 메뉴에서 곧장 들어왔으면, 저장·취소 뒤에 관리 창을 닫는다 */
  const setEdit = (h: KidHomeworkRow | null) => {
    setEditState(h);
    if (h === null && onEditDone) onEditDone();
  };
  const [del, setDel] = useState<KidHomeworkRow | null>(null);
  const startedNew = useRef(false);
  const mainId = mainTimetable(roster.kidTimetables)?.id ?? null;
  const placesOf = (homeworkId: string) =>
    homeworkPlaces({ homeworkId, timetableId: mainId, blocks: roster.kidBlocks, items: roster.kidBlockItems, activities: roster.kidActivities, categories: roster.kidCategories, weekend: roster.kidWeekendItems });

  const blank = (): KidHomeworkRow => ({
    id: newId(),
    name: '',
    subject: 'other',
    emoji: subjectOf('other').emoji,
    minutes: null,
    memo: null,
    active: true,
    weekdays: [1, 2, 3, 4, 5],
    specificDates: [],
    dayMemos: {},
    activityId: null,
    sort: list.reduce((m, h) => Math.max(m, h.sort), 0) + 1,
  });

  // 메뉴에서 "새 숙제 등록"으로 왔으면 빈 숙제로 시작
  if (initialEdit === 'new' && !edit && !startedNew.current) {
    startedNew.current = true;
    queueMicrotask(() => setEditState(blank()));
  }

  /** 순서 바꾸기: 끌어서(마우스·손가락) 다른 줄 자리에 놓는다. 모든 숙제의 순서 값을 1,2,3…으로 다시 매긴다 */
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }));
  const [dragId, setDragId] = useState<string | null>(null);
  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    const from = list.findIndex((h) => h.id === String(e.active.id));
    const to = e.over ? list.findIndex((h) => h.id === String(e.over!.id)) : -1;
    if (from < 0 || to < 0 || from === to) return;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const changed = next.map((h, k) => ({ ...h, sort: k + 1 })).filter((h) => h.sort !== list.find((x) => x.id === h.id)?.sort);
    if (changed.length) void mutate({ upsert: { kidHomeworks: changed } }, '');
  };

  if (edit) {
    const isNew = !list.some((h) => h.id === edit.id);
    const valid = edit.name.trim().length > 0;
    const pickSubject = (subject: KidSubject) => {
      // 이모지를 직접 바꾸지 않았다면(지금 과목의 기본 이모지) 새 과목의 기본 이모지로 따라간다
      const follow = !edit.emoji || edit.emoji === subjectOf(edit.subject).emoji;
      setEdit({ ...edit, subject, emoji: follow ? subjectOf(subject).emoji : edit.emoji });
    };
    return (
      <div className="space-y-3">
        <Field label="이름">
          <input
            className={inputClass}
            value={edit.name}
            maxLength={40}
            placeholder="예: 국어 문제집 2쪽"
            onChange={(e) => setEdit({ ...edit, name: e.target.value })}
            autoFocus={isNew}
          />
        </Field>
        <div>
          <span className="mb-1 flex items-center justify-between text-sm font-medium text-stone-600">
            시간표 칸에 보일 이름
            <span className="text-[#E0607E]">
              {charCount(edit.shortName ?? '')}/{HOMEWORK_SHORT_MAX}자
            </span>
          </span>
          <input
            className={inputClass}
            value={edit.shortName ?? ''}
            maxLength={HOMEWORK_SHORT_MAX}
            placeholder={homeworkShort({ name: edit.name || '수학기탄', shortName: null })}
            onChange={(e) => setEdit({ ...edit, shortName: clipChars(e.target.value, HOMEWORK_SHORT_MAX) || null })}
          />
          <p className="mt-1.5 flex items-center gap-2 text-xs text-stone-500">
            <span className="inline-block w-[58px] whitespace-nowrap rounded-md bg-[#FFF0C4] px-1 py-0.5 text-[10.5px] font-semibold text-[#7A5A00]">
              {homeworkShort(edit.name ? edit : { name: '수학기탄', shortName: null })}
              <small className="ml-0.5 text-[8.5px] opacity-70">{edit.minutes ?? 20}</small>
            </span>
            ← 칸 안에서 이렇게 보여요 (비우면 이름 앞 4자)
          </p>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-stone-600">과목</span>
          <div className="flex flex-wrap gap-1.5">
            {HOMEWORK_SUBJECTS.map((s) => (
              <Chip key={s.id} on={edit.subject === s.id} onClick={() => pickSubject(s.id)}>
                {s.emoji} {s.label}
              </Chip>
            ))}
          </div>
        </div>
        <EmojiField value={edit.emoji} onChange={(emoji) => setEdit({ ...edit, emoji })} />
        <MinutesField value={edit.minutes} onChange={(minutes) => setEdit({ ...edit, minutes })} />

        <Field label="어느 학원 숙제인가요? (선택)">
          <select className={inputClass} value={edit.activityId ?? ''} onChange={(e) => setEdit({ ...edit, activityId: e.target.value || null })}>
            <option value="">연결 안 함</option>
            {acts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="메모(선택)">
          <input className={inputClass} value={edit.memo ?? ''} maxLength={200} onChange={(e) => setEdit({ ...edit, memo: e.target.value || null })} />
        </Field>
        <label className="flex min-h-11 items-center gap-3 rounded-xl bg-stone-50 px-3">
          <input type="checkbox" className="h-6 w-6 accent-rose-500" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
          <span className="text-base">
            사용 중 <span className="text-sm text-stone-500">(끄면 숙제 목록에서만 남고 화면엔 안 떠요)</span>
          </span>
        </label>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => setEdit(null)}>
            취소
          </Button>
          <Button
            variant="primary"
            className="flex-1 !bg-rose-500 disabled:!bg-stone-300"
            disabled={!valid}
            onClick={() => {
              void mutate({ upsert: { kidHomeworks: [{ ...edit, name: edit.name.trim() }] } }, isNew ? '숙제를 넣었어요' : '저장했어요');
              setEdit(null);
            }}
          >
            저장
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {list.length === 0 && <p className="text-base text-stone-500">숙제를 한 번 등록해 두면 시간표 메뉴에서 바로 골라 넣을 수 있어요.</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={(e) => setDragId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
        <ul className="space-y-2">
          {list.map((h) => (
            <HwRow key={h.id} h={h} where={placesOf(h.id)} act={h.activityId ? acts.find((a) => a.id === h.activityId) : undefined} dragging={dragId === h.id} onEdit={() => setEdit(h)} onDelete={() => setDel(h)} />
          ))}
        </ul>
      </DndContext>
      <Button className="w-full" onClick={() => setEdit(blank())}>
        + 숙제 추가
      </Button>
      <p className="text-sm text-stone-500">숙제는 시간표의 일정(블록)을 눌러 골라 넣어요. 토·일 숙제는 맨 아래 "주말 숙제" 칸에서 넣어요. 순서는 줄 왼쪽 ☰를 끌어서 바꿔요.</p>
      {del && (
        <ConfirmDialog
          title={`"${del.name}"을 지울까요?`}
          body="이 숙제의 체크 기록도 함께 지워져요. 잠시 안 쓰려면 '사용 중'을 끄면 돼요."
          confirmLabel="지우기"
          danger
          onConfirm={() => {
            void mutate({ remove: { kidHomeworks: [del] } }, '지웠어요');
            setDel(null);
          }}
          onCancel={() => setDel(null)}
        />
      )}
    </div>
  );
}

/** 예상 시간(분): 빠른 선택 칩 10·20·30·40·60 + 직접 입력(5~300분) */
export function MinutesField({ value, onChange, label = '예상 시간(분)' }: { value: number | null; onChange: (m: number | null) => void; label?: string }) {
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-stone-600">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_MINUTES.map((m) => (
          <Chip key={m} on={value === m} onClick={() => onChange(value === m ? null : m)}>
            {m}
          </Chip>
        ))}
        <label className="flex items-center gap-1">
          <input
            type="number"
            inputMode="numeric"
            min={5}
            max={300}
            step={5}
            aria-label="예상 시간 직접 입력(분)"
            value={value ?? ''}
            placeholder="직접"
            onChange={(e) => {
              const n = Number(e.target.value);
              onChange(e.target.value === '' ? null : Math.max(0, Math.min(300, Math.round(n))));
            }}
            className={`${inputClass} !w-20 text-center`}
          />
          <span className="text-base text-stone-600">분</span>
        </label>
      </div>
      <p className="mt-1 text-sm text-stone-500">비워 두면 시간 없이 등록돼요. 오늘 숙제 합계에 더해져요.</p>
    </div>
  );
}

function Chip({ on, onClick, wide, children }: { on: boolean; onClick: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full border-2 px-3 text-base font-semibold ${wide ? 'flex-1' : ''} ${on ? 'border-rose-400 bg-rose-400 text-white' : 'border-stone-200 bg-white text-stone-600 active:bg-stone-50'}`}
    >
      {children}
    </button>
  );
}

/** 숙제 목록의 한 줄: 끌기 손잡이(☰) + 요일 표시(월~일) + 고치기 + 삭제. 줄을 끌어 다른 줄 위에 놓으면 순서가 바뀐다 */
function HwRow({ h, act, where, dragging, onEdit, onDelete }: { h: KidHomeworkRow; where: string; act: { emoji: string; name: string } | undefined; dragging: boolean; onEdit: () => void; onDelete: () => void }) {
  const drag = useDraggable({ id: h.id });
  const drop = useDroppable({ id: h.id });
  const t = drag.transform;
  return (
    <li
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      style={{ transform: t ? `translate3d(${t.x}px, ${t.y}px, 0)` : undefined }}
      className={`relative flex items-start gap-2 rounded-2xl border-2 bg-white p-2 pb-10 ${h.active ? 'border-stone-200' : 'border-stone-100 opacity-60'} ${dragging ? 'z-20 shadow-xl ring-2 ring-rose-300' : ''} ${drop.isOver && !dragging ? 'border-rose-400 bg-rose-50' : ''}`}
    >
      <button
        type="button"
        aria-label={`${h.name} 순서 바꾸기(끌어서)`}
        {...drag.listeners}
        {...drag.attributes}
        className="flex h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-2xl text-stone-400 active:cursor-grabbing active:bg-stone-100"
      >
        ☰
      </button>
      <button type="button" onClick={onEdit} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-2xl">{h.emoji}</span>
        <span className="min-w-0">
          <span className="block truncate font-jua text-lg">{h.name}</span>
          <span className="block truncate text-sm text-stone-500">
            {subjectOf(h.subject).label}
            {act ? ` · ${act.emoji}${act.name}` : ''}
            {h.minutes ? ` · ${h.minutes}분` : ''}
            {!h.active ? ' · 사용 안 함' : ''}
          </span>
        </span>
      </button>
      <button type="button" onClick={onDelete} className="min-h-11 shrink-0 rounded-full border-2 border-red-200 px-3 text-base font-semibold text-red-600 active:bg-red-50">
        삭제
      </button>
      <button type="button" onClick={onEdit} tabIndex={-1} aria-hidden className="absolute right-3 bottom-2 left-14 flex flex-wrap items-center gap-1 text-left">
          <span className="block truncate text-[12.5px] text-[#9A9088]">{where}</span>
      </button>
    </li>
  );
}
