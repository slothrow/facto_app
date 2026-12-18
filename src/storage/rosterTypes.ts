// 2단계 데이터(반·학생·대기자·체험·결석). SPEC_students.md 10장 테이블과 1:1로 대응한다.
// 1단계(AppData)와 달리 행 단위로 저장한다(학생이 많아지고, 두 사람이 동시에 다른 학생을 고쳐도 덮어쓰지 않게).
// 비어 있는 값은 null(= DB의 null).
import type { Weekday } from '../engine/types.ts';

/** SPEC 2.1의 n: 4=5세, 5=6세, 6=7세, 7=초1 … 10=초4 */
export type GradeCode = number;

export interface ClassRow {
  id: string;
  weekday: Weekday;
  /** 'HH:MM' 24시간제, 10분 단위 */
  startTime: string;
  /** 비어 있으면 학년 미정 */
  gradeCode: GradeCode | null;
  gradeBasisYear: number | null;
  alias: string | null;
  openedOn: string | null;
  /** 폐반일. 이 날부터 운영하지 않는다 */
  closedOn: string | null;
  memo: string | null;
  /** 수업 길이(분, 30~120, 10분 단위). 비면 50 */
  lessonMinutes?: number;
  /** 기간 한정: 이 수업월('YYYY-MM')부터 minutesTo까지만 lessonMinutes, 그 밖은 50분. 둘 다 비면 항상 lessonMinutes */
  minutesFrom?: string | null;
  minutesTo?: string | null;
}

/** 연락처 관계. 'student' = 학생 본인(PROMPTS_19). jsonb라 DB 변경 없음 */
export type GuardianRelation = 'mom' | 'dad' | 'student' | 'other';

export interface Guardian {
  name: string;
  relation: GuardianRelation;
  /** 숫자만 */
  phone: string;
  isPrimary: boolean;
}

/** { 요일번호: 'HH:MM'(그 시각 이후 가능) 또는 null(아무 때나) }. 없는 요일은 불가 */
export type Availability = Partial<Record<Weekday, string | null>>;

export type StudentStatus = 'active' | 'paused' | 'left';

export interface StudentRow {
  id: string;
  name: string;
  gender: 'M' | 'F' | null;
  birthday: string | null;
  /** 생일이 없을 때 입력한 학년과 그 학년도 */
  gradeCode: GradeCode | null;
  gradeBasisYear: number | null;
  /** 조기입학 +1, 유예 -1 */
  gradeAdjust: number;
  school: string | null;
  studentPhone: string | null;
  guardians: Guardian[];
  address: string | null;
  registeredOn: string | null;
  firstClassOn: string | null;
  status: StudentStatus;
  /** 휴원 시작 / 퇴원일 */
  statusFrom: string | null;
  /** 휴원 종료 */
  statusTo: string | null;
  leaveReason: string | null;
  availability: Availability;
  /** 특이사항(카드 맨 위 고정 메모) */
  notice: string | null;
  needsReview: boolean;
  /** 카톡 대화방 검색어(예: "홍길동 7세"). 비우면 이름을 쓴다. 3단계에 생긴 칸이라 예전 데이터엔 없을 수 있다 */
  kakaoSearch?: string | null;
  /** 부르는 이름(개인브리핑 {이름} 자리). 비면 이름에서 자동으로 만든다. 27단계에 생긴 칸 */
  callName?: string | null;
}

/** 한 쌍을 한 줄로. studentId < siblingId */
export interface SiblingRow {
  studentId: string;
  siblingId: string;
}

export interface EnrollmentRow {
  id: string;
  studentId: string;
  classId: string;
  startDate: string;
  /** 마지막 날(포함). null이면 진행 중 */
  endDate: string | null;
}

export type CounselingType = 'new' | 'regular' | 'parent' | 'move' | 'other';

export interface CounselingNoteRow {
  id: string;
  studentId: string;
  date: string;
  type: CounselingType;
  content: string;
  nextContactOn: string | null;
}

export type WaitlistStage = 'inquiry' | 'trial_booked' | 'trial_done' | 'enrolled' | 'dropped';
export type WaitlistSource = 'referral' | 'blog' | 'flyer' | 'other';

export interface WaitlistGuardian {
  name: string;
  relation: GuardianRelation;
  phone: string;
}

export interface WaitlistRow {
  id: string;
  name: string;
  gradeCode: GradeCode | null;
  gradeBasisYear: number | null;
  birthday: string | null;
  guardian: WaitlistGuardian | null;
  wish: Availability;
  inquiredOn: string | null;
  source: WaitlistSource | null;
  stage: WaitlistStage;
  stageHistory: { stage: WaitlistStage; date: string }[];
  memo: string | null;
  studentId: string | null;
  /** 희망 시작 시기 'YYYY-MM'. 비우면 언제든. 5단계에 생긴 칸이라 예전 데이터엔 없을 수 있다 */
  wishStartMonth?: string | null;
}

export interface TrialLessonRow {
  id: string;
  date: string;
  classId: string | null;
  waitlistId: string | null;
  /** 대기자에 연결하지 않았을 때 이름 */
  name: string;
  memo: string | null;
  /** 시작 시간 'HH:MM'. 보통 정규수업 뒤 6:30 이후 */
  startTime: string | null;
  /** 대기자에 연결하지 않았을 때 학년 */
  gradeCode: GradeCode | null;
  gradeBasisYear: number | null;
}

/** 토요보강 예약: 보강데이 30분 타임 하나에 학생 1명 */
export interface MakeupBookingRow {
  id: string;
  studentId: string;
  date: string;
  startTime: string;
  memo: string | null;
}

export interface AbsenceRow {
  date: string;
  classId: string;
  studentId: string;
}

// ---------------------------------------------------------------
// 3단계: 교육과정 진도 + 브리핑 (SPEC_briefing.md 8장)
// ---------------------------------------------------------------

export type { StageId } from '../engine/curriculum.ts';
import type { StageId } from '../engine/curriculum.ts';

/** 반 진도 기준점: 이 수업월에 이 단계 몇 단원. 베이직은 단원 없음(null) */
export interface ProgressAnchorRow {
  id: string;
  classId: string;
  courseMonth: string;
  stage: StageId;
  unit: number | null;
  /** 그 수업월 1회차의 주차(1~4). B1-3이면 unit 1, unitWeek 3. 예전 데이터에는 없을 수 있다(=1) */
  unitWeek?: number;
  memo: string | null;
}

/** 베이직 수업 계획: (반, 날짜)별 제목·브리핑 문구 */
export interface BasicLessonRow {
  id: string;
  classId: string;
  date: string;
  title: string;
  text: string;
}

/** 브리핑 문구 저장소: 코드당 문구 1개 */
export interface BriefingTextRow {
  code: string;
  text: string;
}

/** 개인 문구 저장소: 코드당 문구 1개({이름} 자리 포함) */
export type PersonalBriefingTextRow = BriefingTextRow;

/** class = 전체브리핑, personal = 개인브리핑 */
export type BriefingKind = 'class' | 'personal';

/** 보낸 기록. textSnapshot = 실제로 보낸 문구 */
export interface BriefingRow {
  id: string;
  date: string;
  classId: string;
  studentId: string;
  /** 27단계에 생긴 칸. 없으면 class */
  kind?: BriefingKind;
  code: string;
  textSnapshot: string;
  /** ISO 시각 */
  sharedAt: string;
  sharedBy?: string | null;
}

// ---------------------------------------------------------------
// 4단계: 반 편성 시뮬레이터 (SPEC_simulator.md 8장)
// 시안에서 무엇을 해도 실제 반·학생은 바뀌지 않는다. [적용하기]에서만 반영.
// ---------------------------------------------------------------

export type SimDraftStatus = 'editing' | 'applied' | 'archived';
export type SimGradeView = 'current' | 'next';
export type SimTag = 'keep' | 'move' | 'leaving' | 'new' | 'undecided';

/** 시안을 만들 때의 실제 반·배정 상태(변경 목록·"시안 만든 뒤 바뀐 내용" 비교용) */
export interface SimSnapshot {
  classes: Pick<ClassRow, 'id' | 'weekday' | 'startTime' | 'gradeCode' | 'gradeBasisYear' | 'alias'>[];
  /** 반별 학생 */
  members: { classId: string; studentId: string }[];
}

export interface SimAppliedSummary {
  option: string;
  lines: string[];
}

export interface SimDraftRow {
  id: string;
  name: string;
  baseDate: string;
  sourceDraftId: string | null;
  status: SimDraftStatus;
  gradeView: SimGradeView;
  memo: string | null;
  /** 마지막으로 고친 시각(ISO). 반·아이를 고쳐도 앱이 함께 바꾼다 */
  editedAt: string;
  appliedAt: string | null;
  appliedSummary: SimAppliedSummary | null;
  baseSnapshot: SimSnapshot;
}

export interface SimClassRow {
  id: string;
  draftId: string;
  /** 원래 실제 반. 시안에서 새로 만든 반이면 null */
  sourceClassId: string | null;
  weekday: Weekday;
  startTime: string;
  gradeCode: GradeCode | null;
  gradeBasisYear: number | null;
  alias: string | null;
  memo: string | null;
  /** 빼놓은 반(시간표에서 빠짐, 삭제 아님) */
  removed: boolean;
  /** 합쳐진 대상 시안 반 */
  mergedInto: string | null;
  /** 새 반 시작 진도 */
  startStage: StageId | null;
  startUnit: number | null;
  /** 수업 길이(ClassRow와 같은 뜻) */
  lessonMinutes?: number;
  minutesFrom?: string | null;
  minutesTo?: string | null;
}

export interface SimMemberRow {
  id: string;
  draftId: string;
  simClassId: string;
  studentId: string | null;
  waitlistId: string | null;
  /** 아직 대기자 등록 전인 상담 아이. 적용할 때 반영하지 않는다 */
  tempName: string | null;
  tag: SimTag;
  memo: string | null;
  /** 반 안 이름 순서(PROMPTS_28). 없으면 만든 순 */
  sortOrder?: number | null;
}

/** (날짜, 반) 출석 확인 완료 기록(SPEC_home 3.2). 결석을 표시하면 자동으로 남긴다 */
export interface AttendanceCheckRow {
  date: string;
  classId: string;
  checkedAt: string;
  /** DB가 로그인 사용자로 채운다(앱은 보내지 않음) */
  checkedBy?: string | null;
}

export type TaskCategory = '운영' | '행사' | '세무' | '홍보';

/** 직접 추가한 할 일(SPEC_home 4.6) */
export interface TaskRow {
  id: string;
  title: string;
  dueDate: string;
  memo: string | null;
  category: TaskCategory | null;
  createdAt: string;
  createdBy?: string | null;
}

export type TaskRecurrence =
  | { type: 'monthly'; day: number | 'last' }
  | { type: 'yearly'; month: number; day: number }
  /** 행사일 이름에 keyword가 들어간 행사 날짜 + offsetDays */
  | { type: 'event'; keyword: string; offsetDays: number };

/** 반복 할 일 템플릿(SPEC_home 4.4) */
export interface TaskTemplateRow {
  id: string;
  title: string;
  description: string | null;
  category: TaskCategory;
  recurrence: TaskRecurrence;
  /** 기한 며칠 전부터 보일지 */
  leadDays: number;
  enabled: boolean;
  sort: number;
  memo: string | null;
}

export type TaskStatus = 'done' | 'snoozed' | 'hidden';

/** 모든 할 일의 상태(SPEC_home 4.1). 키 예: auto:calendar_export:2027-01, tpl:<id>:2027-02-10, manual:<id> */
export interface TaskStateRow {
  taskKey: string;
  status: TaskStatus;
  snoozeUntil: string | null;
  memo: string | null;
  doneAt: string | null;
  doneBy?: string | null;
}

/** 공용 할 일 달력의 한 줄(26단계, SPEC_home 8장) */
export interface TodoRow {
  id: string;
  date: string;
  text: string;
  done: boolean;
  starred: boolean;
  /** 같은 날짜 안의 순서(작을수록 위) */
  sort: number;
  /** DB가 로그인 사용자로 채운다 */
  createdBy?: string | null;
}

// ---------------------------------------------------------------
// 7단계: 하린이 시간표(SPEC_harin 10장). 공부방 데이터와 연결 없음
// ---------------------------------------------------------------

/** 시간표 버전(예: 2학기, 겨울방학). isMain은 하나만 true */
export interface KidTimetableRow {
  id: string;
  name: string;
  memo: string | null;
  isMain: boolean;
  sort: number;
  createdAt?: string;
  /** 시간표에 보이는 시작·끝('HH:MM', 10분 단위). 비면 13:00~23:00. 일정이 밖에 있으면 그만큼만 넓혀 보인다 */
  viewStart?: string;
  viewEnd?: string;
}

/** 종류(학원·이동·식사·휴식·숙제·기타 + 추가) */
export interface KidCategoryRow {
  id: string;
  name: string;
  /** '#rrggbb' */
  color: string;
  emoji: string;
  /** 이동(자동 계산 전용, 삭제 불가) */
  isTravel: boolean;
  /** 학원(블록이 학원 목록에서 고른다, 삭제 불가) */
  isActivity: boolean;
  /** 새 블록 기본 길이(분) */
  defaultMinutes: number;
  sort: number;
}

/** 학원(수업) */
export interface KidActivityRow {
  id: string;
  name: string;
  emoji: string;
  color: string;
  place: string | null;
  memo: string | null;
  /** 이동 시간(분) */
  travelMinutes: number;
  /** 집에서 듣는 수업(이동 없음) */
  isHome: boolean;
  sort: number;
  /** 시간표 칸에 보일 이름(최대 5자). 비면 이름 앞 5자 */
  shortName?: string | null;
  /** 이동 방향: both = 가고 오기(기본), before = 가는 길만, after = 오는 길만 */
  travelMode?: 'both' | 'before' | 'after';
}

/** 시간표의 한 칸. 이동 블록은 저장하지 않는다 */
export interface KidBlockRow {
  id: string;
  timetableId: string;
  /** 1=월 … 5=금 */
  weekday: number;
  /** 'HH:MM' 10분 단위 */
  startTime: string;
  endTime: string;
  categoryId: string;
  activityId: string | null;
  title: string | null;
  memo: string | null;
  /** 이 블록만 앞·뒤 이동 시간(분). null이면 학원 기본값, 0이면 이동 없음 */
  travelBeforeOverride: number | null;
  travelAfterOverride: number | null;
  /** 시간표 칸에 보일 이름(최대 5자). 비면 이름 앞 5자 */
  shortName?: string | null;
}

/** 숙제 과목(고정 5개) */
export type KidSubject = 'korean' | 'english' | 'math' | 'reading' | 'other';

/**
 * 하린이 숙제(SPEC_harin 15장, 11단계 개정). 한 번 등록해 두고 날짜별로 계산해서 보여 준다.
 * "하는 날"은 직접 고른다: 매주 반복 요일(weekdays, 1=월 … 7=일) + 특정 날짜(specificDates). 둘 중 하나라도 맞으면 그날 숙제.
 * activityId는 어느 학원 숙제인지 표시·색에만 쓰고 날짜 계산에는 쓰지 않는다.
 * (예전 칸 repeat_type·due_rule·due_date는 DB에 남겨 두고 더 이상 쓰지 않는다)
 */
export interface KidHomeworkRow {
  id: string;
  name: string;
  subject: KidSubject;
  emoji: string;
  /** 예상 시간(분) */
  minutes: number | null;
  memo: string | null;
  active: boolean;
  /** 매주 반복 요일(1=월 … 7=일) */
  weekdays: number[] | null;
  /** 특정 날짜 'YYYY-MM-DD' (한 번만, 이번 주만 다르게) */
  specificDates: string[];
  /** 요일·날짜마다 짧은 메모. 키는 요일('1'~'7') 또는 날짜('YYYY-MM-DD'), 날짜가 요일보다 먼저 */
  dayMemos: Record<string, string>;
  /** 어느 학원 숙제인지(표시·색 전용) */
  activityId: string | null;
  sort: number;
  /** 시간표 칸에 보일 이름(최대 4자). 비면 이름 앞 4자 */
  shortName?: string | null;
}

/** 숙제 체크(그 숙제를 해야 하는 날짜 기준) */
export interface KidHomeworkCheckRow {
  date: string;
  homeworkId: string;
  doneAt: string;
  doneBy?: string | null;
}

/** 앱 개선 요청 메모(SPEC_home 9장) */
export interface DevRequestRow {
  id: string;
  text: string;
  done: boolean;
  doneAt: string | null;
  sort: number;
  createdBy?: string | null;
  /** 작성 시각(ISO). DB가 채우고, 화면에는 날짜만 보인다 */
  createdAt: string;
  /** 선생님 요청(request) / 개발자 제안(proposal). 예전 행은 request */
  kind?: 'request' | 'proposal';
  /** 진행 중(open) → 확인해 주세요(check) → 끝(done). 예전 행은 done 값에서 */
  status?: 'open' | 'check' | 'done';
}

/** 앱개선 대화(답글). 개발자가 [반영했어요]를 켜면 요청이 "확인해 주세요"가 된다 */
export interface DevRequestCommentRow {
  id: string;
  requestId: string;
  body: string;
  marksDone: boolean;
  createdBy?: string | null;
  authorRole: 'teacher' | 'developer';
  authorName?: string | null;
  createdAt: string;
  /** 개발자가 이 답글을 [완료]한 시각. 없으면 안 고친 것(31단계) */
  doneAt?: string | null;
}

/** 결석 보강: 이 날짜에 이 반으로 보강 오는 아이(그 반 명단·브리핑 목록에 보강 학생으로 들어간다) */
export interface ClassGuestRow {
  date: string;
  classId: string;
  studentId: string;
}

/** 하린 시간표 블록 안 할 일(도서관 등). 숙제 목록의 숙제와 연결할 수 있다(SPEC_harin 18장) */
export interface KidBlockItemRow {
  id: string;
  blockId: string;
  /** 숙제 목록의 숙제와 연결(체크 기록을 같이 쓴다). 직접 입력이면 null */
  homeworkId: string | null;
  title: string;
  /** 예상 시간(분) */
  minutes: number | null;
  sort: number;
  /** 이 칸에서의 짧은 메모(예: 1~10쪽). 최대 60자 */
  memo?: string | null;
}

/** 하린 시간표의 토·일 칸 항목(SPEC_harin 22장). 시간표 버전마다 따로 저장 */
export interface KidWeekendItemRow {
  id: string;
  timetableId: string;
  /** 6=토, 7=일 */
  day: 6 | 7;
  categoryId: string;
  title: string;
  /** 'HH:MM'(선택) */
  startTime: string | null;
  /** 걸리는 시간(분, 선택) */
  minutes: number | null;
  memo: string | null;
  sort: number;
  /** 숙제를 골라 넣은 항목이면 그 숙제(이름·메모·체크를 숙제에서 읽는다). 직접 적은 항목이면 null */
  homeworkId?: string | null;
}

export interface RosterData {
  classes: ClassRow[];
  students: StudentRow[];
  siblings: SiblingRow[];
  enrollments: EnrollmentRow[];
  counselingNotes: CounselingNoteRow[];
  waitlist: WaitlistRow[];
  trialLessons: TrialLessonRow[];
  absences: AbsenceRow[];
  makeupBookings: MakeupBookingRow[];
  progressAnchors: ProgressAnchorRow[];
  basicLessons: BasicLessonRow[];
  briefingTexts: BriefingTextRow[];
  personalBriefingTexts: PersonalBriefingTextRow[];
  briefings: BriefingRow[];
  simDrafts: SimDraftRow[];
  simClasses: SimClassRow[];
  simMembers: SimMemberRow[];
  attendanceChecks: AttendanceCheckRow[];
  classGuests: ClassGuestRow[];
  tasks: TaskRow[];
  taskStates: TaskStateRow[];
  taskTemplates: TaskTemplateRow[];
  todos: TodoRow[];
  kidTimetables: KidTimetableRow[];
  kidCategories: KidCategoryRow[];
  kidActivities: KidActivityRow[];
  kidBlocks: KidBlockRow[];
  kidBlockItems: KidBlockItemRow[];
  kidWeekendItems: KidWeekendItemRow[];
  kidHomeworks: KidHomeworkRow[];
  kidHomeworkChecks: KidHomeworkCheckRow[];
  devRequests: DevRequestRow[];
  devRequestComments: DevRequestCommentRow[];
}

export type RosterKey = keyof RosterData;

/** 저장 순서(참조되는 쪽 먼저). 삭제는 이 순서의 반대로 한다 */
export const ROSTER_KEYS: RosterKey[] = [
  'classes',
  'students',
  'siblings',
  'enrollments',
  'counselingNotes',
  'waitlist',
  'trialLessons',
  'absences',
  'makeupBookings',
  'progressAnchors',
  'basicLessons',
  'briefingTexts',
  'personalBriefingTexts',
  'briefings',
  'simDrafts',
  'simClasses',
  'simMembers',
  'attendanceChecks',
  'classGuests',
  'tasks',
  'taskStates',
  'taskTemplates',
  'todos',
  'kidTimetables',
  'kidCategories',
  'kidActivities',
  'kidBlocks',
  'kidHomeworks',
  'kidBlockItems',
  'kidWeekendItems',
  'kidHomeworkChecks',
  'devRequests',
  'devRequestComments',
];

/** 하린이 시간표 표(백업 복원은 따로: replace_kid_timetable) */
export const KID_KEYS = ['kidTimetables', 'kidCategories', 'kidActivities', 'kidBlocks', 'kidHomeworks', 'kidHomeworkChecks', 'kidBlockItems', 'kidWeekendItems'] as const;

export const emptyRoster = (): RosterData => ({
  classes: [],
  students: [],
  siblings: [],
  enrollments: [],
  counselingNotes: [],
  waitlist: [],
  trialLessons: [],
  absences: [],
  makeupBookings: [],
  progressAnchors: [],
  basicLessons: [],
  briefingTexts: [],
  personalBriefingTexts: [],
  briefings: [],
  simDrafts: [],
  simClasses: [],
  simMembers: [],
  attendanceChecks: [],
  classGuests: [],
  tasks: [],
  taskStates: [],
  taskTemplates: [],
  todos: [],
  kidTimetables: [],
  kidCategories: [],
  kidActivities: [],
  kidBlocks: [],
  kidBlockItems: [],
  kidWeekendItems: [],
  kidHomeworks: [],
  kidHomeworkChecks: [],
  devRequests: [],
  devRequestComments: [],
});

type RowOf<K extends RosterKey> = RosterData[K][number];

/** 행 하나를 가리키는 키 */
export function rowKey<K extends RosterKey>(key: K, row: RowOf<K>): string {
  switch (key) {
    case 'siblings': {
      const r = row as SiblingRow;
      return `${r.studentId}|${r.siblingId}`;
    }
    case 'absences': {
      const r = row as AbsenceRow;
      return `${r.date}|${r.classId}|${r.studentId}`;
    }
    case 'briefingTexts':
    case 'personalBriefingTexts':
      return (row as BriefingTextRow).code;
    case 'classGuests': {
      const r = row as ClassGuestRow;
      return `${r.date}|${r.classId}|${r.studentId}`;
    }
    case 'attendanceChecks': {
      const r = row as AttendanceCheckRow;
      return `${r.date}|${r.classId}`;
    }
    case 'taskStates':
      return (row as TaskStateRow).taskKey;
    case 'kidHomeworkChecks': {
      const r = row as KidHomeworkCheckRow;
      return `${r.date}|${r.homeworkId}`;
    }
    default:
      return (row as { id: string }).id;
  }
}

/** 한 번에 저장할 변경 묶음. upsert = 추가 또는 고치기 */
export interface RosterChange {
  upsert?: Partial<{ [K in RosterKey]: RosterData[K] }>;
  remove?: Partial<{ [K in RosterKey]: RosterData[K] }>;
}

/** 변경을 메모리의 데이터에 적용한다(화면 즉시 반영용, 저장소 구현도 같이 쓴다) */
export function applyChange(data: RosterData, change: RosterChange): RosterData {
  const next: RosterData = { ...data };
  for (const key of ROSTER_KEYS) {
    const ups = change.upsert?.[key] as RowOf<typeof key>[] | undefined;
    const rems = change.remove?.[key] as RowOf<typeof key>[] | undefined;
    if (!ups?.length && !rems?.length) continue;
    const list = [...(data[key] as RowOf<typeof key>[])];
    const index = new Map(list.map((r, i) => [rowKey(key, r), i]));
    const removed = new Set((rems ?? []).map((r) => rowKey(key, r)));
    for (const r of ups ?? []) {
      const k = rowKey(key, r);
      const i = index.get(k);
      if (i === undefined) {
        index.set(k, list.length);
        list.push(r);
      } else list[i] = r;
    }
    (next as unknown as Record<RosterKey, unknown[]>)[key] = list.filter((r) => !removed.has(rowKey(key, r)));
  }
  return next;
}

export const newId = () => crypto.randomUUID();
