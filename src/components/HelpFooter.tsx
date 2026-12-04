// 오른쪽 아래 ? 도움말 버튼. 누르면 아래에서 짧은 사용법 시트(3줄 이하, 쉬운 말, 버튼 이름은 굵게).
import { useState, type ReactNode } from 'react';
import type { Help } from '../app/help.ts';
import { HelpIcon } from './icons.tsx';
import { BottomSheet } from './ui.tsx';

/** "**굵게**" 표시를 글자 굵기로 바꾼다 */
function rich(line: string): ReactNode[] {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') ? (
      <b key={i} className="font-extrabold text-ink">
        {part.slice(2, -2)}
      </b>
    ) : (
      part
    ),
  );
}

export function HelpFooter({ help }: { help: Help }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${help.title} 사용법`}
        className="fixed right-[max(0.875rem,calc(50%-320px+0.875rem))] bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink2 shadow-[0_2px_8px_rgba(16,24,40,.1)] hover:bg-hover"
      >
        <HelpIcon className="h-5 w-5" />
      </button>
      {open && (
        <BottomSheet title={`${help.title} 사용법`} onClose={() => setOpen(false)}>
          <ol className="space-y-2.5 text-[15px] leading-snug text-ink2">
            {help.lines.map((l, i) => (
              <li key={l} className="flex gap-2">
                <span className="w-4 shrink-0 font-bold text-ink3">{i + 1}</span>
                <span>{rich(l)}</span>
              </li>
            ))}
          </ol>
        </BottomSheet>
      )}
    </>
  );
}
