// 브리핑 문구 카드: 머리(연한 학년 바탕, 왼쪽 줄 없음)에 진도 코드 17px 굵게 + 오른쪽 "3:30반 · 초3". 문구 부분(children)은 전체/개인 화면이 채운다.
import { navigate } from '../../app/router.ts';
import { gradeTone } from '../../components/ClassChip.tsx';
import { Button } from '../../components/ui.tsx';
import { formatTimeKo, shortTime } from '../../engine/classTime.ts';
import { STAGE_NAMES } from '../../engine/curriculum.ts';
import { classGradeCodeOn } from '../../engine/grade.ts';
import type { ClassRow } from '../../storage/rosterTypes.ts';
import { courseMonthLabel } from '../curriculum/curriculumModel.ts';
import { classGradeLabel } from '../roster/rosterModel.ts';
import type { ClassBriefing } from './briefingModel.ts';

const HEAD: Record<string, string> = { g0: 'bg-g0', g1: 'bg-g1', g2: 'bg-g2', g3: 'bg-g3', gx: 'bg-gx' };

export function CodeCard({ b, cls, date, children }: { b: ClassBriefing; cls: ClassRow; date: string; children: React.ReactNode }) {
  const session = b.result.kind !== 'noSession' ? b.result : null;
  const tone = gradeTone(classGradeCodeOn(cls, date));
  const code = b.result.kind === 'code' ? b.result.code : b.result.kind === 'basic' ? STAGE_NAMES.basic : '진도?';
  return (
    <section className="overflow-hidden rounded-box border border-line bg-surface">
      <div className={`flex items-center gap-2 border-b border-line2 px-3.5 py-2.5 ${HEAD[tone]}`}>
        <span className="text-[17px] font-extrabold">{code}</span>
        <span className="ml-auto text-[13.5px] font-semibold text-ink2">
          {shortTime(cls.startTime)}반 · {classGradeLabel(cls, date)}
          {session && <> · {courseMonthLabel(session.courseMonth)} {session.weekNo}주</>}
        </span>
      </div>
      <div className="px-3.5 pb-3 pt-2.5">
        <p className="sr-only">{formatTimeKo(cls.startTime)}</p>
        {b.result.kind === 'unset' ? (
          <div className="space-y-2 py-1">
            <p className="text-[15px] font-bold">이 반의 진도를 먼저 맞춰 주세요.</p>
            <Button className="w-full" onClick={() => navigate(`/roster/class/${cls.id}`)}>
              진도 맞추러 가기
            </Button>
          </div>
        ) : b.result.kind === 'done' ? (
          <p className="py-1 text-[15px] text-ink2">이 반은 과정을 다 마쳤어요.</p>
        ) : (
          <>
            {b.result.kind === 'basic' && <p className="text-[17px] font-extrabold">{b.plan?.title || '(제목 없음)'}</p>}
            {children}
          </>
        )}
      </div>
    </section>
  );
}
