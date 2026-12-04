// 체험수업 카드: 메모 한 칸(시간도 손으로: 7시, 6:40, 6시반…). 양식 없이 적고 자동 저장, 길게 눌러 지우기.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRoster } from '../../app/RosterContext.tsx';
import { PlusIcon } from '../../components/icons.tsx';
import { ConfirmDialog } from '../../components/ui.tsx';
import { useLongPress } from '../../components/useLongPress.ts';
import type { TrialLessonRow } from '../../storage/rosterTypes.ts';
import { newTrial, trialText, withTrialText } from './planModel.ts';

const SAVE_DELAY = 700;

function TrialCard({ row, isDraft, autoFocus, onDone }: { row: TrialLessonRow; isDraft: boolean; autoFocus?: boolean; onDone: () => void }) {
  const { roster, mutate } = useRoster();
  const saved = trialText(roster, row);
  const [text, setText] = useState(saved);
  const [confirm, setConfirm] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const last = useRef(saved);
  const timer = useRef<number | null>(null);
  const press = useLongPress(() => setConfirm(true));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  // 다른 곳에서 글이 바뀌면 따라간다(고치는 중이 아닐 때만)
  useEffect(() => {
    if (document.activeElement !== ref.current) {
      setText(saved);
      last.current = saved;
    }
  }, [saved]);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const flush = (value: string) => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const v = value.trim();
    if (v === last.current.trim()) {
      if (!v && isDraft) onDone();
      return;
    }
    last.current = v;
    if (!v) {
      // 다 지우면 칸도 지운다(빈 칸을 남기지 않는다)
      if (!isDraft) void mutate({ remove: { trialLessons: [row] } }, '');
      onDone();
      return;
    }
    void mutate({ upsert: { trialLessons: [withTrialText(row, v)] } }, '');
    if (isDraft) onDone();
  };

  return (
    <>
      <textarea
        ref={ref}
        value={text}
        rows={1}
        aria-label="체험수업 메모"
        placeholder="예: 7시 이서윤 7세 엄마 010-…"
        onChange={(e) => {
          setText(e.target.value);
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => flush(e.target.value), SAVE_DELAY);
        }}
        onBlur={(e) => flush(e.target.value)}
        className="mb-1.5 block w-full resize-none overflow-hidden rounded-ctl border border-trial-edge bg-[#F6FAFE] px-3 py-2.5 text-[15px] leading-normal focus:border-pri focus:outline-none"
        {...press}
      />
      {confirm && (
        <ConfirmDialog
          title="이 체험수업을 지울까요?"
          confirmLabel="지우기"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            if (!isDraft) void mutate({ remove: { trialLessons: [row] } }, '');
            onDone();
          }}
        />
      )}
    </>
  );
}

/** 날짜(+반)의 체험 카드들과 [＋ 체험수업 칸 추가]. classId가 null이면 반에 안 붙은 체험 */
export function TrialCards({ date, classId, addLabel = '체험수업 칸 추가' }: { date: string; classId: string | null; addLabel?: string }) {
  const { roster } = useRoster();
  const [drafts, setDrafts] = useState<TrialLessonRow[]>([]);
  const rows = roster.trialLessons.filter((t) => t.date === date && (t.classId ?? null) === classId);
  const shown = new Set(rows.map((r) => r.id));
  const live = drafts.filter((d) => !shown.has(d.id));

  return (
    <div>
      {rows.map((r) => (
        <TrialCard key={r.id} row={r} isDraft={false} onDone={() => undefined} />
      ))}
      {live.map((d) => (
        <TrialCard key={d.id} row={d} isDraft autoFocus onDone={() => setDrafts((x) => x.filter((y) => y.id !== d.id))} />
      ))}
      <button
        type="button"
        onClick={() => setDrafts((x) => [...x, newTrial(date, classId)])}
        className="flex h-[46px] w-full items-center justify-center gap-1.5 rounded-ctl border-[1.5px] border-dashed border-[#CDD2D9] text-[14.5px] font-bold text-ink2 hover:bg-hover"
      >
        <PlusIcon className="h-[18px] w-[18px]" />
        {addLabel}
      </button>
    </div>
  );
}
