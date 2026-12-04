// 폭 768 이상(PC·태블릿)인지. 달력 칸 높이(폰 112 / PC 96)에서 줄 수를 계산할 때 쓴다.
import { useEffect, useState } from 'react';

const QUERY = '(min-width: 768px)';

export function useIsWide(): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}
