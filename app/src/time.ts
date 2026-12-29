import {
  DEFAULT_THRESHOLD,
  type ItemData,
  type MetaData,
  type PreviousDayGroup,
  type RunSlot,
  type RunWaitingState,
  type ScoreHintState,
  type Sky,
  type Threshold,
  type TodayModel,
  type TodayRunEntry,
  type TopicData,
  type TopicModel,
  type TopicRunEntry,
  type VisitState,
} from './types.ts';

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
export const VISIT_GAP_MS = 30 * MINUTE_MS;
export const RUN_GRACE_MS = 90 * MINUTE_MS;

function partsFor(date: Date, timeZone?: string): Record<string, string> {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const out: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== 'literal') out[part.type] = part.value;
  }
  return out;
}

export function localDateKey(date: Date, timeZone?: string): string {
  const p = partsFor(date, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

export function localHour(date: Date, timeZone?: string): number {
  const raw = Number(partsFor(date, timeZone).hour ?? '0');
  return raw === 24 ? 0 : raw;
}

export function formatHHMM(date: Date, timeZone?: string): string {
  const p = partsFor(date, timeZone);
  const hour = p.hour === '24' ? '00' : (p.hour ?? '00');
  return `${hour}:${p.minute ?? '00'}`;
}

export function formatDateShort(date: Date, timeZone?: string): string {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== 'literal') p[part.type] = part.value;
  }
  return `${p.weekday} ${p.day} ${p.month}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + deltaDays));
  const yy = String(shifted.getUTCFullYear()).padStart(4, '0');
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function skyForHour(hour: number): Sky {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h < 8) return 'night';
  if (h < 16) return 'morn';
  return 'dusk';
}

export function skyForIso(iso: string, timeZone?: string): Sky {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'night';
  return skyForHour(localHour(d, timeZone));
}

export function validCadenceHours(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0 || raw > 24 || 24 % raw !== 0) {
    return 8;
  }
  return raw;
}

export function localDayRunSlots(meta: MetaData, now: Date, timeZone?: string): RunSlot[] {
  const anchorMs = Date.parse(meta.lastRun);
  if (!Number.isFinite(anchorMs)) return [];
  const cadence = validCadenceHours(meta.cadenceHours);
  const stepMs = cadence * HOUR_MS;
  const todayKey = localDateKey(now, timeZone);
  const nowMs = now.getTime();

  // Bracket wide enough for any time zone offset (UTC-12..UTC+14) and DST shift days.
  const startWindow = nowMs - 40 * HOUR_MS;
  const endWindow = nowMs + 40 * HOUR_MS;
  const firstK = Math.floor((startWindow - anchorMs) / stepMs);
  const lastK = Math.ceil((endWindow - anchorMs) / stepMs);

  const slots: RunSlot[] = [];
  for (let k = firstK; k <= lastK; k++) {
    const ms = anchorMs + k * stepMs;
    const d = new Date(ms);
    if (localDateKey(d, timeZone) !== todayKey) continue;
    const endMs = ms + stepMs;
    let status: RunSlot['status'];
    let progressPct: number;
    if (nowMs >= endMs) {
      status = 'past';
      progressPct = 100;
    } else if (nowMs < ms) {
      status = 'future';
      progressPct = 0;
    } else {
      status = 'current';
      progressPct = Math.max(0, Math.min(100, ((nowMs - ms) / stepMs) * 100));
    }
    slots.push({
      iso: d.toISOString(),
      ms,
      hhmm: formatHHMM(d, timeZone),
      sky: skyForHour(localHour(d, timeZone)),
      status,
      progressPct,
    });
  }
  return slots;
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(1, Math.floor(totalMinutes));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours < 24) return rem === 0 ? `${hours}h` : `${hours}h ${rem}m`;
  const days = Math.floor(hours / 24);
  const rh = hours % 24;
  return rh === 0 ? `${days}d` : `${days}d ${rh}h`;
}

export function formatRelativeAge(iso: string, now: Date): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.floor((now.getTime() - ts) / MINUTE_MS);
  if (diffMin <= 0) return 'just now';
  return `${formatDuration(diffMin)} ago`;
}

export function formatCountdown(
  nextRunIso: string,
  now: Date,
): { state: RunWaitingState; late: boolean; text: string } {
  const ts = Date.parse(nextRunIso);
  if (!Number.isFinite(ts)) return { state: 'upcoming', late: false, text: '' };
  const diffMs = ts - now.getTime();
  if (diffMs > 0) {
    const mins = Math.max(1, Math.ceil(diffMs / MINUTE_MS));
    return { state: 'upcoming', late: false, text: `in ${formatDuration(mins)}` };
  }
  const elapsedMs = -diffMs;
  if (elapsedMs < RUN_GRACE_MS) {
    return { state: 'running', late: false, text: 'Expected soon' };
  }
  const lateMin = Math.floor(elapsedMs / MINUTE_MS);
  return {
    state: 'late',
    late: true,
    text: `Late by ${formatDuration(lateMin)}`,
  };
}

export function isNewVisit(previous: VisitState | null, now: Date): boolean {
  if (!previous || !previous.lastActiveAt) return true;
  const lastActiveMs = Date.parse(previous.lastActiveAt);
  if (!Number.isFinite(lastActiveMs)) return true;
  return now.getTime() - lastActiveMs > VISIT_GAP_MS;
}

export function shouldOpenScoreHint(
  hint: ScoreHintState | null,
  startedNewVisit: boolean,
): boolean {
  if (hint?.dontShowAgain) return false;
  if (!hint || hint.shownAt === null) return true;
  return startedNewVisit;
}

export function resolveVisit(previous: VisitState | null, now: Date): VisitState {
  const nowIso = now.toISOString();
  if (!previous || !previous.lastActiveAt) {
    return {
      previousVisitAt: null,
      previousSeenRunAt: null,
      currentSeenRunAt: null,
      lastActiveAt: nowIso,
    };
  }
  const lastActiveMs = Date.parse(previous.lastActiveAt);
  if (!Number.isFinite(lastActiveMs)) {
    return {
      previousVisitAt: null,
      previousSeenRunAt: null,
      currentSeenRunAt: null,
      lastActiveAt: nowIso,
    };
  }
  if (isNewVisit(previous, now)) {
    return {
      previousVisitAt: previous.lastActiveAt,
      previousSeenRunAt: previous.currentSeenRunAt,
      currentSeenRunAt: previous.currentSeenRunAt,
      lastActiveAt: nowIso,
    };
  }
  return {
    previousVisitAt: previous.previousVisitAt,
    previousSeenRunAt: previous.previousSeenRunAt,
    currentSeenRunAt: previous.currentSeenRunAt,
    lastActiveAt: nowIso,
  };
}

export function recordLoadedRun(visit: VisitState, runAtIso: string | null): VisitState {
  if (!runAtIso) return visit;
  const runMs = Date.parse(runAtIso);
  if (!Number.isFinite(runMs)) return visit;
  const normalized = new Date(runMs).toISOString();
  const currentMs = visit.currentSeenRunAt ? Date.parse(visit.currentSeenRunAt) : -Infinity;
  if (Number.isFinite(currentMs) && runMs <= currentMs) return visit;
  return { ...visit, currentSeenRunAt: normalized };
}

export function isRunNew(runAtIso: string, previousSeenRunAt: string | null): boolean {
  if (!previousSeenRunAt) return true;
  const runMs = Date.parse(runAtIso);
  const prevMs = Date.parse(previousSeenRunAt);
  if (!Number.isFinite(runMs) || !Number.isFinite(prevMs)) return true;
  return runMs > prevMs;
}

export function dayLabelFor(
  iso: string,
  now: Date,
  timeZone?: string,
): { key: string; label: string; isToday: boolean; isYesterday: boolean } {
  const d = new Date(iso);
  const todayKey = localDateKey(now, timeZone);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  if (Number.isNaN(d.getTime())) {
    return { key: '', label: '', isToday: false, isYesterday: false };
  }
  const key = localDateKey(d, timeZone);
  if (key === todayKey) return { key, label: 'today', isToday: true, isYesterday: false };
  if (key === yesterdayKey) return { key, label: 'yesterday', isToday: false, isYesterday: true };
  if (key === tomorrowKey) return { key, label: 'tomorrow', isToday: false, isYesterday: false };
  return { key, label: formatDateShort(d, timeZone), isToday: false, isYesterday: false };
}

export function safeHttpUrl(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildTodayModel(
  meta: MetaData,
  items: readonly ItemData[],
  followedIds: ReadonlySet<string>,
  now: Date,
  previousVisitAt: string | null,
  previousSeenRunAt: string | null,
  timeZone?: string,
  threshold: Threshold = DEFAULT_THRESHOLD,
): TodayModel {
  const todayKey = localDateKey(now, timeZone);
  const slots = localDayRunSlots(meta, now, timeZone);

  const byRun = new Map<string, { ms: number; items: ItemData[]; hidden: number }>();
  for (const item of items) {
    const ms = Date.parse(item.runAt);
    if (!Number.isFinite(ms)) continue;
    const key = new Date(ms).toISOString();
    let bucket = byRun.get(key);
    if (!bucket) {
      bucket = { ms, items: [], hidden: 0 };
      byRun.set(key, bucket);
    }
    if (followedIds.has(item.topic)) {
      if (item.score >= threshold) {
        bucket.items.push(item);
      } else {
        bucket.hidden += 1;
      }
    }
  }

  // Ensure meta.lastRun is represented even if all Topics were empty in that Run.
  const lastRunMs = Date.parse(meta.lastRun);
  if (Number.isFinite(lastRunMs)) {
    const lastKey = new Date(lastRunMs).toISOString();
    if (!byRun.has(lastKey)) {
      byRun.set(lastKey, { ms: lastRunMs, items: [], hidden: 0 });
    }
  }

  const allRuns: TodayRunEntry[] = [...byRun.entries()]
    .map(([iso, bucket]) => {
      const d = new Date(bucket.ms);
      const day = dayLabelFor(iso, now, timeZone);
      return {
        key: iso,
        iso,
        ms: bucket.ms,
        hhmm: formatHHMM(d, timeZone),
        sky: skyForHour(localHour(d, timeZone)),
        dayLabel: day.label,
        isToday: day.isToday,
        isWaiting: false,
        waitingState: null,
        seen: !isRunNew(iso, previousSeenRunAt),
        items: bucket.items,
        hiddenByThreshold: bucket.hidden,
      };
    })
    .sort((a, b) => a.ms - b.ms);

  const todayRuns = allRuns.filter((r) => r.isToday);
  const olderRuns = allRuns.filter((r) => !r.isToday && r.ms < now.getTime() + 60_000);
  // Keep only arrived Runs strictly before today's local date key, grouped by the newest prior day.
  const priorRuns = olderRuns.filter((r) => localDateKey(new Date(r.ms), timeZone) < todayKey);
  let previousDay: PreviousDayGroup | null = null;
  if (priorRuns.length > 0) {
    const latestPriorKey = localDateKey(new Date(priorRuns[priorRuns.length - 1]!.ms), timeZone);
    const dayRuns = priorRuns
      .filter((r) => localDateKey(new Date(r.ms), timeZone) === latestPriorKey)
      .sort((a, b) => b.ms - a.ms);
    const newest = dayRuns[0]!;
    const day = dayLabelFor(newest.iso, now, timeZone);
    const totalItems = dayRuns.reduce((sum, r) => sum + r.items.length, 0);
    const newItems = dayRuns.reduce((sum, r) => sum + (r.seen ? 0 : r.items.length), 0);
    const allNew = dayRuns.every((r) => !r.seen);
    const allSeen = dayRuns.every((r) => r.seen);
    const base = `${totalItems} Item${totalItems === 1 ? '' : 's'}`;
    let countLabel: string;
    if (allNew || (totalItems > 0 && newItems === totalItems)) {
      countLabel = `${base}, new`;
    } else if (allSeen || (totalItems > 0 && newItems === 0)) {
      countLabel = `${base}, seen`;
    } else {
      countLabel = `${base}, ${newItems} new`;
    }
    previousDay = {
      dateKey: latestPriorKey,
      runs: dayRuns,
      heading: day.isYesterday ? 'Yesterday' : formatDateShort(new Date(newest.ms), timeZone),
      isYesterday: day.isYesterday,
      totalItems,
      newItems,
      countLabel,
    };
  }

  // Only the next expected Run is shown as waiting, unless data for it already arrived.
  let waitingRun: TodayRunEntry | null = null;
  const nextRunMs = Date.parse(meta.nextRun);
  if (Number.isFinite(nextRunMs)) {
    const arrived = allRuns.some((r) => r.ms >= nextRunMs);
    if (!arrived) {
      const d = new Date(nextRunMs);
      const day = dayLabelFor(meta.nextRun, now, timeZone);
      const countdown = formatCountdown(meta.nextRun, now);
      waitingRun = {
        key: `wait-${d.toISOString()}`,
        iso: d.toISOString(),
        ms: nextRunMs,
        hhmm: formatHHMM(d, timeZone),
        sky: skyForHour(localHour(d, timeZone)),
        dayLabel: day.label,
        isToday: day.isToday,
        isWaiting: true,
        waitingState: countdown.state,
        seen: false,
        items: [],
        hiddenByThreshold: 0,
      };
    }
  }

  // "You were here" sits between seen (earlier) and new (later) Runs on Today.
  // Absent on first ever visit or when either side is empty.
  const seenRuns = todayRuns.filter((r) => r.seen);
  const newRuns = todayRuns.filter((r) => !r.seen);
  const showHere =
    previousVisitAt !== null &&
    previousSeenRunAt !== null &&
    seenRuns.length > 0 &&
    newRuns.length > 0;
  const hereInsertBeforeIndex = showHere ? todayRuns.findIndex((r) => !r.seen) : -1;
  const newCount = newRuns.reduce((sum, r) => sum + r.items.length, 0);

  let previousVisitHHMM: string | null = null;
  let previousVisitDayNote: string | null = null;
  if (previousVisitAt) {
    const pd = new Date(previousVisitAt);
    if (!Number.isNaN(pd.getTime())) {
      previousVisitHHMM = formatHHMM(pd, timeZone);
      const pDay = dayLabelFor(previousVisitAt, now, timeZone);
      previousVisitDayNote = pDay.isToday ? null : pDay.label;
    }
  }

  return {
    todayKey,
    dateShort: formatDateShort(now, timeZone),
    nowHHMM: formatHHMM(now, timeZone),
    slots,
    runs: todayRuns,
    waitingRun,
    previousDay,
    noRunsToday: todayRuns.length === 0,
    showHere,
    hereInsertBeforeIndex,
    newCount,
    previousVisitHHMM,
    previousVisitDayNote,
  };
}

export function buildTopicModel(
  meta: MetaData,
  data: TopicData,
  threshold: Threshold = DEFAULT_THRESHOLD,
  now: Date = new Date(),
  timeZone?: string,
): TopicModel {
  const byRun = new Map<string, { ms: number; visible: ItemData[]; hidden: number }>();
  const ensureBucket = (ms: number) => {
    const key = new Date(ms).toISOString();
    let bucket = byRun.get(key);
    if (!bucket) {
      bucket = { ms, visible: [], hidden: 0 };
      byRun.set(key, bucket);
    }
    return { key, bucket };
  };

  for (const item of data.items) {
    const ms = Date.parse(item.runAt);
    if (!Number.isFinite(ms)) continue;
    const { bucket } = ensureBucket(ms);
    if (item.score >= threshold) {
      bucket.visible.push(item);
    } else {
      bucket.hidden += 1;
    }
  }

  // Always include the newest Run even when this Topic has no Items in it.
  const latestMs = Date.parse(meta.lastRun);
  if (Number.isFinite(latestMs)) {
    ensureBucket(latestMs);
  }

  const digestByRun = new Map<string, string>();
  for (const d of data.digests) {
    const ms = Date.parse(d.runAt);
    if (!Number.isFinite(ms)) continue;
    const { key } = ensureBucket(ms);
    digestByRun.set(key, d.text);
  }

  const runs: TopicRunEntry[] = [...byRun.entries()]
    .sort((a, b) => b[1].ms - a[1].ms)
    .map(([iso, bucket]) => {
      const d = new Date(bucket.ms);
      const day = dayLabelFor(iso, now, timeZone);
      return {
        key: iso,
        iso,
        ms: bucket.ms,
        hhmm: formatHHMM(d, timeZone),
        sky: skyForIso(iso, timeZone),
        dayLabel: day.label,
        isToday: day.isToday,
        items: bucket.visible,
        hiddenByThreshold: bucket.hidden,
        digest: digestByRun.get(iso) ?? null,
      };
    });

  const visibleCount = runs.reduce((sum, r) => sum + r.items.length, 0);
  return {
    runs,
    visibleCount,
    rawCount: data.items.length,
  };
}
