export type TopicId =
  | 'technology'
  | 'science'
  | 'research'
  | 'business-finance'
  | 'politics-policy'
  | 'world-geopolitics'
  | 'legal-civic'
  | 'health'
  | 'environment'
  | 'sports'
  | 'culture-lifestyle';

export interface TopicDef {
  id: TopicId;
  name: string;
  index: number;
}

export const TOPICS: readonly TopicDef[] = [
  { id: 'technology', name: 'Technology', index: 0 },
  { id: 'science', name: 'Science', index: 1 },
  { id: 'research', name: 'Research', index: 2 },
  { id: 'business-finance', name: 'Business & Finance', index: 3 },
  { id: 'politics-policy', name: 'Politics & Policy', index: 4 },
  { id: 'world-geopolitics', name: 'World / Geopolitics', index: 5 },
  { id: 'legal-civic', name: 'Legal, Crime & Civic', index: 6 },
  { id: 'health', name: 'Health', index: 7 },
  { id: 'environment', name: 'Environment', index: 8 },
  { id: 'sports', name: 'Sports', index: 9 },
  { id: 'culture-lifestyle', name: 'Culture, Entertainment & Lifestyle', index: 10 },
];

export const THRESHOLD_OPTIONS = [4, 5, 6, 7, 8, 9] as const;
export type Threshold = (typeof THRESHOLD_OPTIONS)[number];
export const DEFAULT_THRESHOLD: Threshold = 7;

export const TOPIC_MAP: ReadonlyMap<string, TopicDef> = new Map(
  TOPICS.map((t) => [t.id, t]),
);

export type Sky = 'night' | 'morn' | 'dusk';

export interface MetaData {
  cadenceHours: number;
  lastRun: string;
  nextRun: string;
}

export interface ItemSource {
  name: string;
  domain: string;
}

export interface ItemData {
  id: string;
  topic: TopicId;
  title: string;
  summary: string;
  score: number;
  source: ItemSource;
  url: string;
  publishedAt: string;
  runAt: string;
}

export interface DigestData {
  runAt: string;
  text: string;
}

export interface TodayData {
  items: ItemData[];
}

export interface TopicData {
  topic: TopicId;
  items: ItemData[];
  digests: DigestData[];
}

export type ThemePreference = 'light' | 'dark' | null;

export interface ScoreHintState {
  dontShowAgain: boolean;
  shownAt: string | null;
}

export interface VisitState {
  previousVisitAt: string | null;
  previousSeenRunAt: string | null;
  currentSeenRunAt: string | null;
  lastActiveAt: string | null;
}

export type RunWaitingState = 'upcoming' | 'running' | 'late';

export type Route =
  | { name: 'home' }
  | { name: 'topic'; topic: TopicDef }
  | { name: 'saved' };

export interface RunSlot {
  iso: string;
  ms: number;
  hhmm: string;
  sky: Sky;
  status: 'past' | 'current' | 'future';
  progressPct: number;
}

export interface TodayRunEntry {
  key: string;
  iso: string;
  ms: number;
  hhmm: string;
  sky: Sky;
  dayLabel: string;
  isToday: boolean;
  isWaiting: boolean;
  waitingState: RunWaitingState | null;
  seen: boolean;
  items: ItemData[];
  hiddenByThreshold: number;
}

export interface TopicRunEntry {
  key: string;
  iso: string;
  ms: number;
  hhmm: string;
  sky: Sky;
  dayLabel: string;
  isToday: boolean;
  items: ItemData[];
  hiddenByThreshold: number;
  digest: string | null;
}

export interface TopicModel {
  runs: TopicRunEntry[];
  visibleCount: number;
  rawCount: number;
}

export interface PreviousDayGroup {
  dateKey: string;
  runs: TodayRunEntry[];
  heading: string;
  isYesterday: boolean;
  totalItems: number;
  newItems: number;
  countLabel: string;
}

export interface TodayModel {
  todayKey: string;
  dateShort: string;
  nowHHMM: string;
  slots: RunSlot[];
  runs: TodayRunEntry[];
  waitingRun: TodayRunEntry | null;
  previousDay: PreviousDayGroup | null;
  noRunsToday: boolean;
  showHere: boolean;
  hereInsertBeforeIndex: number;
  newCount: number;
  previousVisitHHMM: string | null;
  previousVisitDayNote: string | null;
}
