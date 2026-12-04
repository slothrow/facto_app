// 학생 정보(시안 v3 학생 정보): 이름 한 칸, 부르는 이름, 등록일, 학년·상태, 연락처 여러 개(관계 칩, ★ 기본, 누르면 전화),
// 다니는 반 목록 + [＋ 반 하나 더], 메모. 성별·생일·학교·주소·첫 수업일·반 이력·결석 기록은 화면에서 뺐다(데이터는 그대로).
import { useState } from 'react';
import { navigate } from '../../../app/router.ts';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { TONE_EDGE, TONE_HEAD, gradeTone } from '../../../components/ClassChip.tsx';
import { NameParts } from '../../../components/NameParts.tsx';
import { ChevronLeft, ChevronRight, PlusIcon, StarIcon } from '../../../components/icons.tsx';
import { BottomSheet, Button, Card, ConfirmDialog, Field, inputClass } from '../../../components/ui.tsx';
import { gradeCodeOn } from '../../../engine/grade.ts';
import { shortDateKo } from '../../../engine/timeFmt.ts';
import { newId, type CounselingNoteRow, type CounselingType, type StudentRow } from '../../../storage/rosterTypes.ts';
import { classDisplayName, enrollmentCovers, studentGradeLabel, studentStatusOn } from '../rosterModel.ts';
import { EnrollSheet } from './EnrollSheet.tsx';
import { StudentForm } from './StudentForm.tsx';
import { LearnedSection } from '../../briefing/LearnedSections.tsx';
import { callNameOf } from '../../../engine/personalBriefing.ts';
import { COUNSELING_LABEL, RELATION_LABEL, STATUS_LABEL, contactsOf, formatPhone, planDeleteStudent, planUnenroll, setPrimaryContact } from './studentModel.ts';

export function StudentCard({ studentId, mode }: { studentId: string; mode?: string }) {
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const s = roster.students.find((x) => x.id === studentId);
  const [editing, setEditing] = useState(mode === 'edit');
  const [adding, setAdding] = useState(false);
  const [removeClassId, setRemoveClassId] = useState<string | null>(null);
  const [classRowId, setClassRowId] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  if (!s) {
    return (
      <Card>
        <p className="mb-3 text-[15px]">학생을 찾을 수 없어요.</p>
        <Button onClick={() => navigate('/roster/students')}>학생 목록으로</Button>
      </Card>
    );
  }

  const status = studentStatusOn(s, today);
  const tone = gradeTone(gradeCodeOn(s, today));
  const contacts = contactsOf(s);
  // 지금 다니는(또는 들어올 예정인) 반들. 한 학생이 두 반에 있을 수 있다
  const mine = roster.enrollments
    .filter((e) => e.studentId === s.id && (!e.endDate || e.endDate >= today))
    .map((e) => ({ e, c: roster.classes.find((c) => c.id === e.classId) }))
    .filter((x): x is { e: (typeof x)['e']; c: NonNullable<(typeof x)['c']> } => Boolean(x.c));

  const makePrimary = (i: number) => {
    const next = setPrimaryContact(contacts, i);
    void mutate({ upsert: { students: [{ ...s, guardians: next }] } }, '기본 연락처를 바꿨어요');
  };

  return (
    <div>
      <header className="mb-2 flex min-h-11 items-center gap-1">
        <button type="button" onClick={() => navigate('/roster/students')} aria-label="학생 목록으로" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-ctl text-ink2 hover:bg-hover">
          <ChevronLeft className="h-[22px] w-[22px]" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[24px] font-extrabold tracking-[-0.4px]">
          <NameParts name={s.name} size={24} subSize={14} />
        </h1>
        <Button onClick={() => setEditing(true)}>정보 고치기</Button>
      </header>

      {s.needsReview && (
        <div className="mb-3 flex items-center gap-2 rounded-box border border-line bg-surface p-3">
          <span className="flex-1 text-[15px] font-bold">확인이 필요해요</span>
          <Button onClick={() => mutate({ upsert: { students: [{ ...s, needsReview: false }] } }, '확인 표시를 지웠어요')}>확인 완료</Button>
        </div>
      )}

      <section className="rounded-box border border-line bg-surface px-4">
        <dl className="divide-y divide-line2 text-[15px]">
          <div className="flex min-h-12 items-center gap-3">
            <dt className="w-20 shrink-0 text-[13px] font-extrabold text-ink2">부르는 이름</dt>
            <dd className="min-w-0 flex-1">
              {/* 보기 화면이라 입력칸 모양이 아니라 그냥 글자. 고치기는 [정보 고치기]에서 */}
              <span className="font-bold">{callNameOf(s) || '—'}</span>
            </dd>
          </div>
          <div className="flex min-h-12 items-center gap-3">
            <dt className="w-20 shrink-0 text-[13px] font-extrabold text-ink2">등록일</dt>
            <dd>{s.registeredOn ? shortDateKo(s.registeredOn, today) : '-'}</dd>
          </div>
          <div className="flex min-h-12 items-center gap-3">
            <dt className="w-20 shrink-0 text-[13px] font-extrabold text-ink2">학년·상태</dt>
            <dd className="flex items-center gap-2">
              <span className={`inline-flex h-[24px] items-center rounded-lg border px-2 text-[13px] font-extrabold ${TONE_HEAD[tone]} ${TONE_EDGE[tone]}`}>{studentGradeLabel(s, today)}</span>
              <span className="font-bold">{STATUS_LABEL[status]}</span>
            </dd>
          </div>
        </dl>
      </section>

      <h2 className="mt-4 mb-2 text-[13px] font-extrabold text-ink2">연락처</h2>
      <section className="rounded-box border border-line bg-surface px-4">
        {contacts.length === 0 ? (
          <p className="py-3.5 text-[15px] text-ink2">연락처가 없어요. [정보 고치기]에서 넣어 주세요.</p>
        ) : (
          <ul className="divide-y divide-line2">
            {contacts.map((g, i) => (
              <li key={i} className="flex min-h-12 items-center gap-2">
                <span className="inline-flex h-[26px] shrink-0 items-center rounded-lg bg-seg px-2 text-[13px] font-extrabold text-ink2">{RELATION_LABEL[g.relation]}</span>
                <a href={`tel:${g.phone}`} className="min-w-0 flex-1 truncate text-[16px] font-bold text-pri underline-offset-2 hover:underline">
                  {formatPhone(g.phone)}
                </a>
                <button type="button" onClick={() => makePrimary(i)} aria-pressed={g.isPrimary} aria-label={g.isPrimary ? '기본 연락처' : '기본 연락처로 바꾸기'} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl ${g.isPrimary ? 'text-brand' : 'text-ink3 hover:bg-hover'}`}>
                  <StarIcon className="h-5 w-5" filled={g.isPrimary} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <h2 className="mt-4 mb-2 text-[13px] font-extrabold text-ink2">다니는 반</h2>
      <section className="rounded-box border border-line bg-surface px-4">
        {mine.length === 0 ? (
          <p className="py-3.5 text-[15px] text-ink2">다니는 반이 없어요.</p>
        ) : (
          <ul className="divide-y divide-line2">
            {mine.map(({ e, c }) => (
              <li key={e.id}>
                {/* 줄은 반 이름 + ›만. 누르면 작은 시트(반 보기 / 이 반에서 빼기) */}
                <button type="button" onClick={() => setClassRowId(c.id)} className="flex min-h-12 w-full items-center gap-1 text-left">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-bold">
                    {classDisplayName(c, today)}
                    {!enrollmentCovers(e, today) && <span className="ml-1 text-[13px] font-normal text-ink2">{shortDateKo(e.startDate, today)}부터</span>}
                  </span>
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-ink3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button className="mb-3 flex w-full items-center justify-center gap-1" onClick={() => setAdding(true)}>
          <PlusIcon className="h-[18px] w-[18px]" /> 반 하나 더
        </Button>
      </section>

      {s.notice && (
        <>
          <h2 className="mt-4 mb-2 text-[13px] font-extrabold text-ink2">메모</h2>
          <p className="whitespace-pre-wrap rounded-box border border-line bg-surface p-3.5 text-[15px]">{s.notice}</p>
        </>
      )}

      <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="mt-4 flex min-h-12 w-full items-center justify-between rounded-box border border-line bg-surface px-4 text-[15px] font-bold text-ink2">
        <span>상담 기록 · 배운 내용</span>
        <ChevronRight className={`h-[18px] w-[18px] transition-transform ${more ? 'rotate-90' : ''}`} />
      </button>
      {more && (
        <div className="mt-3 space-y-4">
          <Counseling student={s} />
          <LearnedSection studentId={s.id} />
        </div>
      )}
      <div className="mt-4">
        <DeleteStudent student={s} />
      </div>

      {editing && (
        <StudentForm
          student={s}
          onClose={() => {
            setEditing(false);
            if (mode === 'edit') navigate(`/roster/student/${s.id}`);
          }}
        />
      )}
      {adding && <EnrollSheet studentId={s.id} keepOthers onClose={() => setAdding(false)} />}
      {classRowId && (
        <BottomSheet title={classDisplayName(roster.classes.find((c) => c.id === classRowId)!, today)} onClose={() => setClassRowId(null)}>
          <div className="divide-y divide-line2 border-y border-line2">
            <button type="button" className="flex min-h-[50px] w-full items-center text-left text-[15px] font-bold text-ink2 hover:bg-hover" onClick={() => navigate(`/roster/class/${classRowId}`)}>
              반 보기
            </button>
            <button type="button" className="flex min-h-[50px] w-full items-center text-left text-[15px] font-bold text-danger hover:bg-hover" onClick={() => { setRemoveClassId(classRowId); setClassRowId(null); }}>
              이 반에서 빼기
            </button>
          </div>
        </BottomSheet>
      )}
      {removeClassId && <UnenrollDialog studentId={s.id} classId={removeClassId} onClose={() => setRemoveClassId(null)} />}
    </div>
  );
}

export function UnenrollDialog({ studentId, classId, onClose }: { studentId: string; classId: string; onClose: () => void }) {
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const [date, setDate] = useState(today);
  const cls = roster.classes.find((c) => c.id === classId);
  return (
    <ConfirmDialog
      title="반에서 뺄까요?"
      body={
        <div className="space-y-3">
          <p>{cls ? classDisplayName(cls, today) : ''}에서 빼요. 지난 기록은 남아요.</p>
          <Field label="이 날부터 반 없음">
            <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value || today)} />
          </Field>
        </div>
      }
      confirmLabel="빼기"
      onCancel={onClose}
      onConfirm={async () => {
        onClose();
        await mutate(planUnenroll(roster, studentId, classId, date), '반에서 뺐어요');
      }}
    />
  );
}

function Counseling({ student }: { student: StudentRow }) {
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [type, setType] = useState<CounselingType>('regular');
  const [content, setContent] = useState('');
  const [next, setNext] = useState('');
  const [removing, setRemoving] = useState<CounselingNoteRow | null>(null);
  const notes = roster.counselingNotes
    .filter((n) => n.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const add = async () => {
    const note: CounselingNoteRow = { id: newId(), studentId: student.id, date, type, content: content.trim(), nextContactOn: next || null };
    if (await mutate({ upsert: { counselingNotes: [note] } }, '상담 기록을 남겼어요')) {
      setContent('');
      setNext('');
      setOpen(false);
    }
  };

  return (
    <Card
      title={
        <span className="flex items-center justify-between">
          상담 기록 {notes.length > 0 && `${notes.length}건`}
          {!open && <Button onClick={() => setOpen(true)}>+ 기록</Button>}
        </span>
      }
    >
      {open && (
        <div className="mb-4 space-y-3 rounded-xl bg-bg p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="날짜">
              <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value || today)} />
            </Field>
            <Field label="유형">
              <select className={inputClass} value={type} onChange={(e) => setType(e.target.value as CounselingType)}>
                {(Object.keys(COUNSELING_LABEL) as CounselingType[]).map((t) => (
                  <option key={t} value={t}>
                    {COUNSELING_LABEL[t]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="내용">
            <textarea className={`${inputClass} min-h-24 py-2`} value={content} onChange={(e) => setContent(e.target.value)} />
          </Field>
          <Field label="다음 연락일 (선택)">
            <input type="date" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button variant="primary" className="flex-1" disabled={!content.trim()} onClick={add}>
              저장
            </Button>
          </div>
        </div>
      )}
      {notes.length === 0 ? (
        <p className="text-base text-ink3">상담 기록이 없어요.</p>
      ) : (
        <ul className="space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-ink">{n.date}</span>
                <span className="rounded-full bg-seg px-2 text-ink2">{COUNSELING_LABEL[n.type]}</span>
                <button type="button" className="ml-auto min-h-11 px-2 text-ink3" onClick={() => setRemoving(n)} aria-label="기록 삭제">
                  삭제
                </button>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-base">{n.content}</p>
              {n.nextContactOn && <p className="mt-1 text-sm text-sky-800">다음 연락: {n.nextContactOn}</p>}
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <ConfirmDialog
          title="상담 기록을 지울까요?"
          body={`${removing.date} ${COUNSELING_LABEL[removing.type]}`}
          confirmLabel="지우기"
          danger
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            const r = removing;
            setRemoving(null);
            await mutate({ remove: { counselingNotes: [r] } }, '지웠어요');
          }}
        />
      )}
    </Card>
  );
}

function DeleteStudent({ student }: { student: StudentRow }) {
  const { roster, mutate } = useRoster();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [typed, setTyped] = useState('');
  return (
    <div className="pt-4">
      <Button variant="ghost" className="w-full text-danger" onClick={() => setStep(1)}>
        개인정보 완전 삭제
      </Button>
      <p className="mt-1 text-center text-sm text-ink3">그만둔 학생은 보통 [정보 고치기]에서 퇴원으로 바꿔요(기록 보존).</p>
      {step === 1 && (
        <ConfirmDialog
          title="완전히 삭제할까요?"
          body="이 학생의 정보와 반 이력, 상담 기록, 결석 기록이 모두 지워지고 되돌릴 수 없어요."
          confirmLabel="다음"
          danger
          onCancel={() => setStep(0)}
          onConfirm={() => setStep(2)}
        />
      )}
      {step === 2 && (
        <ConfirmDialog
          title="이름을 다시 입력하세요"
          body={
            <div className="space-y-2">
              <p>
                삭제하려면 <b>{student.name}</b>을(를) 똑같이 입력하세요.
              </p>
              <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            </div>
          }
          confirmLabel="완전 삭제"
          danger
          onCancel={() => {
            setStep(0);
            setTyped('');
          }}
          onConfirm={async () => {
            if (typed.trim() !== student.name.trim()) return;
            setStep(0);
            if (await mutate(planDeleteStudent(roster, student.id), '삭제했어요')) navigate('/roster/students');
          }}
        />
      )}
    </div>
  );
}
