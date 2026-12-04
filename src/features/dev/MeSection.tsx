// 설정 → 앱개선 → 내 이름·역할(원장님/개발자, 선생님/개발자). 이 기기에 기억한다.
import { useState } from 'react';
import { Card, Field, inputClass } from '../../components/ui.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import type { DevRole } from './devModel.ts';
import { setMe, useMe } from './useMe.ts';

export function MeSection() {
  const me = useMe();
  const [name, setName] = useState(me.name);
  return (
    <Card title="앱개선 · 내 이름과 역할">
      <Field label="이름" hint="앱개선 대화에 이 이름으로 보여요(예: 원장님).">
        <input className={inputClass} value={name} placeholder={me.role === 'developer' ? '개발자' : '원장님'} onChange={(e) => setName(e.target.value)} onBlur={() => setMe({ name: name.trim() })} />
      </Field>
      <p className="mt-3 mb-1.5 text-[13px] font-bold text-ink2">역할</p>
      <Segmented<DevRole>
        value={me.role}
        onChange={(role) => setMe({ role })}
        options={[
          { id: 'teacher', label: '선생님' },
          { id: 'developer', label: '개발자' },
        ]}
        className="!mb-0"
      />
    </Card>
  );
}
