// 안내 달력 하단 안내 문구 편집: "보강 항목들 / 결제 항목들" 두 목록(SPEC 9장, 9단계).
// 설정(기본 문구)과 안내 달력 만들기(이번만 수정)가 같이 쓴다.
import { CloseIcon } from '../../components/icons.tsx';
import { Button, inputClass } from '../../components/ui.tsx';
import type { NoticeItems } from '../../engine/notice.ts';

type Key = keyof NoticeItems;

const SECTIONS: { key: Key; emoji: string; title: string; hint: string }[] = [
  { key: 'makeup', emoji: '', title: '보강 안내', hint: '항목마다 한 줄 요약으로 쓰면 이미지에서 읽기 좋아요.' },
  { key: 'payment', emoji: '', title: '결제 안내', hint: '' },
];

export function NoticeEditor({ value, onChange }: { value: NoticeItems; onChange: (next: NoticeItems) => void }) {
  const set = (key: Key, list: string[]) => onChange({ ...value, [key]: list });
  return (
    <div className="space-y-4">
      {SECTIONS.map((s) => {
        const list = value[s.key];
        return (
          <section key={s.key} className="space-y-2">
            <h3 className="text-base font-bold">
              {s.title} 항목
            </h3>
            {s.hint && <p className="text-sm text-ink3">{s.hint}</p>}
            <ul className="space-y-2">
              {list.map((text, i) => (
                <li key={i} className="flex items-start gap-2">
                  <textarea
                    className={`${inputClass} min-h-12 flex-1 py-2 leading-snug`}
                    rows={2}
                    value={text}
                    aria-label={`${s.title} ${i + 1}번 항목`}
                    onChange={(e) => set(s.key, list.map((t, j) => (j === i ? e.target.value : t)))}
                  />
                  <button
                    type="button"
                    aria-label={`${s.title} ${i + 1}번 항목 지우기`}
                    onClick={() => set(s.key, list.filter((_, j) => j !== i))}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl border border-line text-ink3 active:bg-seg"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            <Button className="w-full" onClick={() => set(s.key, [...list, ''])}>
              + 항목 추가
            </Button>
          </section>
        );
      })}
    </div>
  );
}
