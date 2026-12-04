// "내 이름·역할"(원장님/개발자, 선생님/개발자). 이 기기에 기억하고, 처음엔 로그인 명단(app_members)의 값을 쓴다.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '../../storage/supabaseClient.ts';
import { useAuth } from '../auth/AuthGate.tsx';
import type { DevRole } from './devModel.ts';

export interface Me {
  name: string;
  role: DevRole;
}

const KEY = 'facto-app:me';
const listeners = new Set<() => void>();
let defaults: Me = { name: '', role: 'teacher' };
let override: Partial<Me> = readOverride();
let snapshot: Me = merge();

function readOverride(): Partial<Me> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Partial<Me>) : {};
  } catch {
    return {};
  }
}
function merge(): Me {
  return { name: override.name ?? defaults.name, role: override.role ?? defaults.role };
}
function emit() {
  snapshot = merge();
  listeners.forEach((l) => l());
}

export function setMe(patch: Partial<Me>) {
  override = { ...override, ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(override));
  } catch {
    /* 기억 못 해도 이번 화면에서는 바뀐다 */
  }
  emit();
}

export function useMe(): Me {
  const auth = useAuth();
  const me = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snapshot,
  );
  // 로그인 명단에 적힌 이름·역할(developer면 개발자)을 처음 값으로 쓴다
  useEffect(() => {
    if (!supabase || !auth?.userId) return;
    let alive = true;
    void supabase
      .from('app_members')
      .select('display_name, role')
      .eq('user_id', auth.userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!alive || !data) return;
        defaults = { name: (data.display_name as string) ?? '', role: data.role === 'developer' ? 'developer' : 'teacher' };
        emit();
      });
    return () => {
      alive = false;
    };
  }, [auth?.userId]);
  return me;
}
