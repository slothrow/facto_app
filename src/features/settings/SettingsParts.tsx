// 설정 화면 공통 부품(PROMPTS_25 시안 settings_v1): 머리(‹ 뒤로 + 제목), 줄 묶음, 줄(제목 + 회색 요약 한 줄).
import type { ReactNode } from 'react';
import { navigate } from '../../app/router.ts';
import { ChevronLeft, ChevronRight } from '../../components/icons.tsx';
import { backTarget, groupBack } from './origin.ts';

/**
 * 머리: ‹ 뒤로 + 제목. 뒤로는 들어온 곳(설정 홈 또는 탭 ⚙ 묶음 화면)으로,
 * 모르면 `fallback`(기본: 설정 홈)으로 간다. `group`이면 탭 ⚙ 묶음 화면 자신의 뒤로(설정 홈에서 왔으면 설정 홈, ⚙에서 왔으면 그 탭).
 */
export function ScreenHeader({ title, fallback = '/settings', group }: { title: string; fallback?: string; group?: { path: string; tabPath: string } }) {
  return (
    <header className="mb-3 flex min-h-11 items-center gap-1">
      <button
        type="button"
        onClick={() => navigate(group ? groupBack(group.path, group.tabPath) : backTarget(fallback))}
        aria-label="뒤로"
        className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover"
      >
        <ChevronLeft className="h-[22px] w-[22px]" />
      </button>
      <h1 className="text-[24px] font-extrabold tracking-[-0.4px]">{title}</h1>
    </header>
  );
}

/** 화면 위쪽 설명 한 줄(14px 보조색) */
export const Lead = ({ children }: { children: ReactNode }) => <p className="mb-3 text-[14px] leading-[1.5] text-ink2">{children}</p>;

export function ListGroup({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line2 overflow-hidden rounded-box border border-line bg-surface">{children}</div>;
}

const rowClass = 'flex min-h-14 w-full items-center gap-2.5 px-4 py-2.5 text-left';

/** 줄: 제목 16px 굵게 + 아래 회색 14px 요약. onClick이 없으면 누를 수 없는 줄 */
export function SettingsRow({ title, summary, onClick, right, chevron = true }: { title: ReactNode; summary?: ReactNode; onClick?: () => void; right?: ReactNode; chevron?: boolean }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <b className="block text-[16px] font-bold">{title}</b>
        {summary && <span className="mt-0.5 block text-[14px] text-ink2">{summary}</span>}
      </span>
      {right}
      {chevron && onClick && <ChevronRight className="h-[18px] w-[18px] shrink-0 text-ink3" />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={`${rowClass} hover:bg-hover active:bg-hover`}>
      {body}
    </button>
  ) : (
    <div className={rowClass}>{body}</div>
  );
}

export const Group = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section>
    {title && <h2 className="mb-2 px-1 text-[13px] font-extrabold text-ink2">{title}</h2>}
    <ListGroup>{children}</ListGroup>
  </section>
);
