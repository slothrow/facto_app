// 학생 정보 전체 수정(SPEC 4.1). 이름만 필수.
import { useState } from 'react';
import { todayStr, useRoster } from '../../../app/RosterContext.tsx';
import { BottomSheet, Button, Field, inputClass } from '../../../components/ui.tsx';
import { StarIcon } from '../../../components/icons.tsx';
import { gradeCodeOn, gradeLabel, gradeOptions, gradeToStore } from '../../../engine/grade.ts';
import type { Guardian, GuardianRelation, SiblingRow, StudentRow } from '../../../storage/rosterTypes.ts';
import { RELATION_LABEL, RELATION_ORDER, cleanContacts, contactsOf, digitsOnly, formatPhone, matchesName, nameFieldOf, setPrimaryContact, siblingPair, siblingsOf } from './studentModel.ts';
import { defaultCallName } from '../../../engine/personalBriefing.ts';

interface PickedContact {
  name?: string[];
  tel?: string[];
}
interface ContactsApi {
  select: (props: string[], opts?: { multiple?: boolean }) => Promise<PickedContact[]>;
}
const contactsApi = (): ContactsApi | null => {
  const nav = navigator as Navigator & { contacts?: ContactsApi };
  return 'ContactsManager' in window && nav.contacts ? nav.contacts : null;
};

/** 폰 연락처에서 하나 고르기(SPEC 5.3). 지원하지 않는 브라우저에서는 버튼을 숨긴다 */
export function ContactPickButton({ onPick }: { onPick: (c: { name: string; phone: string }) => void }) {
  const api = contactsApi();
  if (!api) return null;
  return (
    <Button
      className="shrink-0"
      onClick={async () => {
        try {
          const [c] = await api.select(['name', 'tel'], { multiple: false });
          if (c) onPick({ name: c.name?.[0] ?? '', phone: digitsOnly(c.tel?.[0] ?? '') });
        } catch {
          /* 사용자가 취소함 */
        }
      }}
    >
      연락처에서 선택
    </Button>
  );
}

export function StudentForm({ student, onClose }: { student: StudentRow; onClose: () => void }) {
  const { roster, mutate } = useRoster();
  const today = todayStr();
  const [s, setS] = useState<StudentRow>({ ...student, name: nameFieldOf(student) });
  const [contacts, setContacts] = useState<Guardian[]>(() => contactsOf(student));
  const [gradePick, setGradePick] = useState<number | ''>(gradeCodeOn({ ...student, birthday: null }, today) ?? '');
  const [siblings, setSiblings] = useState<string[]>(siblingsOf(roster, student.id));
  const [sibQuery, setSibQuery] = useState('');
  const [more, setMore] = useState(false);
  const set = <K extends keyof StudentRow>(k: K, v: StudentRow[K]) => setS((p) => ({ ...p, [k]: v }));
  const txt = (v: string) => (v.trim() ? v : null);
  const statusChanged = s.status !== student.status;
  const byBirthday = s.birthday ? gradeCodeOn(s, today) : null;
  const chip = (on: boolean) => `min-h-11 rounded-ctl border px-3 text-[15px] font-bold ${on ? 'border-pri bg-pri text-white' : 'border-line bg-surface text-ink'}`;

  const setContact = (i: number, g: Partial<Guardian>) => setContacts((list) => list.map((x, j) => (j === i ? { ...x, ...g } : x)));

  const save = async () => {
    const next: StudentRow = { ...s, name: s.name.trim().replace(/\s+/g, ' ') };
    // 예전 카톡 검색어를 이름 칸으로 합쳤으면 검색어도 같은 값으로 맞춘다(이름 칸 값으로 찾는다)
    if (nameFieldOf(student) !== student.name.trim()) next.kakaoSearch = next.name;
    if (gradePick !== '') {
      const keep = gradeCodeOn({ ...student, birthday: null }, today) === gradePick;
      if (!keep) Object.assign(next, gradeToStore(gradePick, today));
    } else Object.assign(next, { gradeCode: null, gradeBasisYear: null });
    next.guardians = cleanContacts(contacts);
    if (statusChanged && !next.statusFrom) next.statusFrom = today;

    const before = new Set(siblingsOf(roster, student.id));
    const after = new Set(siblings);
    const addPairs: SiblingRow[] = [...after].filter((x) => !before.has(x)).map((x) => siblingPair(student.id, x));
    const removePairs: SiblingRow[] = [...before].filter((x) => !after.has(x)).map((x) => siblingPair(student.id, x));
    const ok = await mutate({ upsert: { students: [next], siblings: addPairs }, remove: { siblings: removePairs } }, '학생 정보를 저장했어요');
    if (ok) onClose();
  };

  const sibCandidates = sibQuery ? roster.students.filter((x) => x.id !== student.id && !siblings.includes(x.id) && matchesName(x.name, sibQuery)).slice(0, 6) : [];

  return (
    <BottomSheet title="학생 정보 고치기" onClose={onClose}>
      <div className="space-y-4">
        <Field label="이름" hint="박선우 초3처럼 적으면 뒤는 작게 보여요.">
          <input className={inputClass} value={s.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="부르는 이름" hint="개인브리핑 {이름} 자리에 들어가요.">
          <input className={inputClass} value={s.callName ?? ''} placeholder={defaultCallName(s.name) || '자동'} onChange={(e) => set('callName', txt(e.target.value))} />
        </Field>
        <Field label="등록일">
          <input type="date" className={inputClass} value={s.registeredOn ?? ''} onChange={(e) => set('registeredOn', e.target.value || null)} />
        </Field>

        <Field label="학년">
          {s.birthday ? (
            <p className="flex min-h-11 items-center text-[15px] font-bold">{gradeLabel(byBirthday)}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {[{ code: '' as const, label: '미정' }, ...gradeOptions()].map((g) => (
                <button key={g.code} type="button" aria-pressed={gradePick === g.code} onClick={() => setGradePick(g.code)} className={`min-w-[3.6rem] ${chip(gradePick === g.code)}`}>
                  {g.label}
                </button>
              ))}
            </div>
          )}
        </Field>

        <Field label="상태">
          <div className="flex gap-2">
            {(['active', 'paused', 'left'] as const).map((st) => (
              <button key={st} type="button" aria-pressed={s.status === st} onClick={() => setS((p) => ({ ...p, status: st, statusFrom: st === student.status ? student.statusFrom : today, statusTo: st === student.status ? student.statusTo : null }))} className={`flex-1 ${chip(s.status === st)}`}>
                {st === 'active' ? '재원' : st === 'paused' ? '휴원' : '퇴원'}
              </button>
            ))}
          </div>
        </Field>
        {statusChanged && s.status !== 'active' && (
          <div className={s.status === 'paused' ? 'grid grid-cols-2 gap-3' : ''}>
            <Field label={s.status === 'paused' ? '휴원 시작' : '퇴원일'}>
              <input type="date" className={inputClass} value={s.statusFrom ?? ''} onChange={(e) => set('statusFrom', e.target.value || null)} />
            </Field>
            {s.status === 'paused' && (
              <Field label="돌아올 날 (선택)">
                <input type="date" className={inputClass} value={s.statusTo ?? ''} onChange={(e) => set('statusTo', e.target.value || null)} />
              </Field>
            )}
          </div>
        )}

        <div>
          <span className="mb-1 block text-[13px] font-bold text-ink2">연락처</span>
          <ul className="divide-y divide-line2 border-y border-line2">
            {contacts.map((g, i) => (
              <li key={i} className="space-y-2 py-2.5">
                <div className="flex items-center gap-1.5">
                  {RELATION_ORDER.map((r) => (
                    <button key={r} type="button" aria-pressed={g.relation === r} onClick={() => setContact(i, { relation: r as GuardianRelation })} className={`flex-1 text-[14px] ${chip(g.relation === r)}`}>
                      {RELATION_LABEL[r]}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input className={inputClass} inputMode="tel" placeholder="010-0000-0000" value={formatPhone(g.phone)} onChange={(e) => setContact(i, { phone: digitsOnly(e.target.value) })} />
                  <ContactPickButton onPick={(c) => setContact(i, { phone: c.phone, name: g.name || c.name })} />
                  <button type="button" aria-pressed={g.isPrimary} aria-label={g.isPrimary ? '기본 연락처' : '기본 연락처로 바꾸기'} onClick={() => setContacts(setPrimaryContact(contacts, i))} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl ${g.isPrimary ? 'text-brand' : 'text-ink3 hover:bg-hover'}`}>
                    <StarIcon className="h-5 w-5" filled={g.isPrimary} />
                  </button>
                  <button type="button" aria-label="연락처 지우기" onClick={() => setContacts(contacts.filter((_, j) => j !== i))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-[18px] text-ink3 hover:bg-hover">
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Button className="mt-2 w-full" onClick={() => setContacts([...contacts, { name: '', relation: contacts.length === 0 ? 'mom' : contacts.some((c) => c.relation === 'dad') ? 'other' : 'dad', phone: '', isPrimary: contacts.length === 0 }])}>
            + 연락처 추가
          </Button>
        </div>

        <Field label="메모" hint="학교·생일·주소 등은 여기에 적어요. 학생 정보 맨 위에 보여요.">
          <textarea className={`${inputClass} min-h-24 py-2`} value={s.notice ?? ''} onChange={(e) => set('notice', txt(e.target.value))} />
        </Field>

        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="flex min-h-11 w-full items-center text-[14px] font-bold text-ink2">
          더 보기 (형제자매·확인 표시)
        </button>
        {more && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {siblings.map((id) => (
                <button key={id} type="button" onClick={() => setSiblings(siblings.filter((x) => x !== id))} className={chip(false)}>
                  {roster.students.find((x) => x.id === id)?.name ?? '?'} ×
                </button>
              ))}
            </div>
            <input className={inputClass} placeholder="형제자매 이름 찾기" value={sibQuery} onChange={(e) => setSibQuery(e.target.value)} />
            {sibCandidates.map((x) => (
              <Button key={x.id} className="w-full text-left" onClick={() => { setSiblings([...siblings, x.id]); setSibQuery(''); }}>
                {x.name} 연결
              </Button>
            ))}
            <label className="flex min-h-11 items-center gap-2 text-[15px]">
              <input type="checkbox" className="h-5 w-5 accent-pri" checked={s.needsReview} onChange={(e) => set('needsReview', e.target.checked)} />
              확인 필요 표시
            </label>
          </div>
        )}

        <Button variant="primary" className="w-full" disabled={!s.name.trim()} onClick={save}>
          저장
        </Button>
      </div>
    </BottomSheet>
  );
}
