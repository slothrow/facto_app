// 모든 탭 머리: 제목(탭 이름과 같게) + 오른쪽 [바로가기 1개] + 톱니(그 탭 설정). ⋯ 메뉴는 쓰지 않는다.
import type { ReactNode } from 'react';
import { GearIcon } from './icons.tsx';

export interface Shortcut {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  /** 하린시간표처럼 앱에서 유일하게 튀는 버튼 */
  tone?: 'plain' | 'harin';
}

export function PageHeader({ title, shortcut, onGear }: { title: string; shortcut?: Shortcut; onGear?: () => void }) {
  return (
    <header className="mb-1 flex min-h-11 items-center gap-1.5">
      <h1 className="min-w-0 flex-1 truncate text-[24px] font-extrabold tracking-[-0.4px]">{title}</h1>
      {shortcut &&
        (shortcut.tone === 'harin' ? (
          <button
            type="button"
            onClick={shortcut.onClick}
            className="flex h-11 items-center gap-1.5 rounded-ctl bg-harin px-3 text-[14px] font-extrabold text-white shadow-[0_2px_6px_rgba(194,24,91,.25)]"
          >
            {shortcut.icon}
            {shortcut.label}
          </button>
        ) : (
          <button type="button" onClick={shortcut.onClick} className="flex h-11 items-center gap-1.5 rounded-ctl px-3 text-[14px] font-bold text-ink2 hover:bg-hover active:bg-hover">
            {shortcut.icon}
            {shortcut.label}
          </button>
        ))}
      {onGear && (
        <button type="button" onClick={onGear} aria-label={`${title} 설정`} className="flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover active:bg-hover">
          <GearIcon className="h-5 w-5" />
        </button>
      )}
    </header>
  );
}
