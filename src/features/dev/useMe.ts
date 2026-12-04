// "내 이름·역할". 로그인 명단(app_members)의 display_name·role을 쓴다(role = developer면 개발자, 그 밖은 선생님).
// 이름은 설정에서 고칠 수 있고(내 행의 display_name 한 칸만 DB가 허용), 역할은 보기만 한다.
// 로그인 없이 쓰는 개발용 모드(Supabase 미설정)에서만 이 기기에 기억한 값을 쓴다.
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
let userId: string | null = null;
let local: Partial<Me> = supabase ? {} : readLocal();
let snapshot: Me = merge();

function readLocal(): Partial<Me> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Partial<Me>) : {};
  } catch {
    return {};
  }
}
function merge(): Me {
  return { name: local.name ?? defaults.name, role: local.role ?? defaults.role };
}
function emit() {
  snapshot = merge();
  listeners.forEach((l) => l());
}

/** 이름 고치기. 로그인 모드는 DB(app_members.display_name), 개발용 모드는 이 기기에만 저장 */
export async function setMyName(name: string): Promise<boolean> {
  const v = name.trim();
  if (!supabase) {
    local = { ...local, name: v };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(local));
    } catch {
      /* 기억 못 해도 이번 화면에서는 바뀐다 */
    }
    emit();
    return true;
  }
  if (!userId || !v) return false;
  const { error } = await supabase.from('app_members').update({ display_name: v }).eq('user_id', userId);
  if (error) return false;
  defaults = { ...defaults, name: v };
  emit();
  return true;
}

/** 개발용 모드(로그인 없음)에서만: 화면 확인용으로 역할을 이 기기에 정한다. 로그인 모드에서는 아무 일도 하지 않는다 */
export function setLocalRole(role: DevRole) {
  if (supabase) return;
  local = { ...local, role };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(local));
  } catch {
    /* 무시 */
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
  useEffect(() => {
    if (!supabase || !auth?.userId) return;
    userId = auth.userId;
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
