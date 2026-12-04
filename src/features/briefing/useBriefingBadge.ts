// 브리핑 탭 빨간 숫자: 오늘 끝난 반 중 덜 보낸 반 수. 앱 열 때·탭 돌아올 때·1분마다 다시 계산한다.
import { useEffect, useState } from 'react';
import { useAppData } from '../../app/AppDataContext.tsx';
import { todayStr, useRoster } from '../../app/RosterContext.tsx';
import { classesOnDate } from '../attendance/attendanceModel.ts';
import { unsentClassCount } from './briefingModel.ts';

export function useBriefingBadge(): number {
  const { data } = useAppData();
  const { roster } = useRoster();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const id = window.setInterval(bump, 60_000);
    const onVis = () => document.visibilityState === 'visible' && bump();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', bump);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', bump);
    };
  }, []);
  void tick;
  const now = new Date();
  const date = todayStr();
  const { classes } = classesOnDate(data, roster, date);
  return unsentClassCount(roster, classes, date, now.getHours() * 60 + now.getMinutes());
}
