// 블록 안 "여기서 할 일" 편집(SPEC_harin 18장): 숙제 목록에서 고르거나 직접 입력, 항목마다 예상 시간(분).
// 예) 16:00 도서관 — 수학 기탄 풀이 20분 / 국어 빠작 문제집 20분 / 단꿈e 온라인 강의 30분.
import { useState } from 'react';
import { Button, inputClass } from '../../components/ui.tsx';
import { formatMinutes, itemsOverBlock, itemsTotalMinutes, makeItem } from '../../engine/harin/index.ts';
import type { KidBlockItemRow, KidHomeworkRow } from '../../storage/rosterTypes.ts';
import { MinutesField } from './HomeworkManage.tsx';

export function BlockItemsEditor({
  blockId,
  items,
  onChange,
  homeworks,
  block,
}: {
  blockId: string;
  items: KidBlockItemRow[];
  onChange: (next: KidBlockItemRow[]) => void;
  /** 숙제 목록(사용 중인 것) */
  homeworks: KidHomeworkRow[];
  /** 지금 편집 중인 블록의 시간(합계가 넘는지 경고) */
  block: { startTime: string; endTime: string };
}) {
  const [picking, setPicking] = useState(false);
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState<number | null>(20);
  const linked = new Set(items.map((i) => i.homeworkId).filter(Boolean));
  const available = homeworks.filter((h) => h.active && !linked.has(h.id));
  const total = itemsTotalMinutes(items);
  const over = items.length > 0 && itemsOverBlock(items, block);

  const addItem = (input: { title: string; minutes: number | null; homeworkId?: string | null }) => {
    const it = makeItem(blockId, items, input);
    if (it) onChange([...items, it]);
  };
  const patch = (id: string, p: Partial<KidBlockItemRow>) => onChange(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const move = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[index], next[j]] = [next[j], next[index]];
    // sort 값을 순서대로 다시 매긴다
    onChange(next.map((it, k) => ({ ...it, sort: k + 1 })));
  };

  return (
    <div className="space-y-3 rounded-2xl bg-sky-50/60 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-base font-semibold text-sky-800">✏️ 여기서 할 일</p>
        {items.length > 0 && <p className="text-sm text-stone-600">합계 {formatMinutes(total)}</p>}
      </div>

      {items.length === 0 && <p className="text-sm text-stone-500">도서관·숙제 시간 같은 블록에 할 일을 적어 두면 시간표 안에 줄마다 보여요.</p>}
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={it.id} className="space-y-1 rounded-xl bg-white p-2">
            <div className="flex items-center gap-1.5">
              <input
                className={`${inputClass} flex-1`}
                value={it.title}
                maxLength={60}
                aria-label={`${i + 1}번 할 일 이름`}
                onChange={(e) => patch(it.id, { title: e.target.value })}
              />
              <input
                type="number"
                inputMode="numeric"
                min={5}
                max={300}
                step={5}
                aria-label={`${i + 1}번 할 일 예상 시간(분)`}
                className={`${inputClass} !w-16 text-center`}
                value={it.minutes ?? ''}
                placeholder="분"
                onChange={(e) => patch(it.id, { minutes: e.target.value === '' ? null : Math.max(0, Math.min(300, Math.round(Number(e.target.value)))) })}
              />
            </div>
            <div className="flex items-center gap-1">
              {it.homeworkId && <span className="rounded-full bg-sky-100 px-2 text-xs font-semibold text-sky-800">숙제 연결</span>}
              <span className="flex-1" />
              <button type="button" aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)} className="h-9 w-9 rounded-lg text-lg text-stone-500 disabled:opacity-30 active:bg-stone-100">
                ↑
              </button>
              <button type="button" aria-label="아래로" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="h-9 w-9 rounded-lg text-lg text-stone-500 disabled:opacity-30 active:bg-stone-100">
                ↓
              </button>
              <button type="button" aria-label="지우기" onClick={() => onChange(items.filter((x) => x.id !== it.id))} className="h-9 rounded-lg px-2 text-sm font-semibold text-red-600 active:bg-red-50">
                지우기
              </button>
            </div>
          </li>
        ))}
      </ul>
      {over && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">⚠️ 할 일 시간 합계({total}분)가 이 일정 길이보다 길어요.</p>}

      {picking ? (
        <div className="space-y-1.5 rounded-xl bg-white p-2">
          <p className="px-1 text-sm font-semibold text-stone-600">숙제 목록에서 고르기</p>
          {available.length === 0 && <p className="px-1 text-sm text-stone-500">고를 수 있는 숙제가 없어요.</p>}
          {available.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                addItem({ title: h.name, minutes: h.minutes, homeworkId: h.id });
                setPicking(false);
              }}
              className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-stone-200 px-2 text-left active:bg-sky-50"
            >
              <span className="text-xl">{h.emoji}</span>
              <span className="min-w-0 flex-1 truncate text-base">{h.name}</span>
              {h.minutes ? <span className="text-sm text-stone-500">{h.minutes}분</span> : null}
            </button>
          ))}
          <Button className="w-full" onClick={() => setPicking(false)}>
            닫기
          </Button>
        </div>
      ) : (
        <Button className="w-full" onClick={() => setPicking(true)} disabled={available.length === 0}>
          + 숙제 목록에서 고르기
        </Button>
      )}

      <div className="space-y-2 rounded-xl bg-white p-2">
        <p className="px-1 text-sm font-semibold text-stone-600">직접 입력</p>
        <input
          className={inputClass}
          value={title}
          maxLength={60}
          placeholder="예: 수학 기탄 풀이"
          aria-label="새 할 일 이름"
          onChange={(e) => setTitle(e.target.value)}
        />
        <MinutesField value={minutes} onChange={setMinutes} label="예상 시간(분)" />
        <Button
          className="w-full"
          disabled={!title.trim()}
          onClick={() => {
            addItem({ title, minutes });
            setTitle('');
          }}
        >
          + 할 일 추가
        </Button>
      </div>
    </div>
  );
}
