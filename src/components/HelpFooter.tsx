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

/** 각 화면 내용 맨 아래 한 줄 "? 이 화면 사용법"(가운데, 13px 보조색). 누르면 사용법 시트. 떠 있는 버튼은 내용을 가려서 없앴다 */
export function HelpFooter({ help }: { help: Help }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-1.5 rounded-ctl px-4 text-[13px] text-ink2 hover:bg-hover">
          <HelpIcon className="h-4 w-4" />
          이 화면 사용법
        </button>
      </div>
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
