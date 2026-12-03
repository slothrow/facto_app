// 설정 화면 이동(앞으로/뒤로) 상태
export type Screen =
  | { k: 'home' }
  | { k: 'meta' }
  | { k: 'clone' }
  | { k: 'acts' }
  | { k: 'act'; id: string }
  | { k: 'hws' }
  | { k: 'hw'; id: string }
  | { k: 'cats' }
  | { k: 'cat'; id: string };

export interface Nav {
  /** 지금 보고 있는 시간표(숙제·학원 요약은 이 시간표 기준) */
  timetableId: string | null;
  go: (s: Screen) => void;
  /** 한 화면 뒤로(맨 앞 화면이면 설정을 닫는다) */
  back: () => void;
  /** 저장 뒤 목록으로 돌아가기와 같다 */
  close: () => void;
}
