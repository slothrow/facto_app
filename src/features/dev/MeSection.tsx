// 설정 → 앱개선 → 내 이름·역할. 이름만 고친다. 역할(선생님/개발자)은 로그인 명단(app_members)에서 와서 보기만 한다.
import { useEffect, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { Card, Field, inputClass } from '../../components/ui.tsx';
import { setMyName, useMe } from './useMe.ts';

export function MeSection() {
  const me = useMe();
  const { showToast } = useAppData();
  const [name, setName] = useState(me.name);
  useEffect(() => setName(me.name), [me.name]);
  const save = async () => {
    if (name.trim() === me.name || !name.trim()) return;
    if (await setMyName(name)) showToast('이름을 바꿨어요');
    else showToast('이름을 바꾸지 못했어요');
  };
  return (
    <Card title="내 이름 · 역할">
      <Field label="이름" hint="앱개선 대화에 이 이름으로 보여요.">
        <input className={inputClass} value={name} placeholder={me.role === 'developer' ? '개발자' : '원장님'} onChange={(e) => setName(e.target.value)} onBlur={() => void save()} />
      </Field>
      <div className="mt-3 flex items-center justify-between border-t border-line2 pt-3">
        <span className="text-[13px] font-extrabold text-ink2">역할</span>
        <span className="text-[15px] font-bold">{me.role === 'developer' ? '개발자' : '선생님'}</span>
      </div>
    </Card>
  );
}
