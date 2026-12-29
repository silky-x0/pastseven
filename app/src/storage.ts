import {
  DEFAULT_THRESHOLD,
  TOPIC_MAP,
  TOPICS,
  type ItemData,
  type ScoreHintState,
  type ThemePreference,
  type Threshold,
  type TopicId,
  type VisitState,
} from './types.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEYS = {
  followed: 'p7.followed',
  saved: 'p7.savedItems',
  visit: 'p7.visit',
  theme: 'p7.theme',
  threshold: 'p7.threshold',
  scoreHint: 'p7.scoreHint',
} as const;

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Blocked storage (private browsing / sandbox).
  }
  return null;
}

function readJson(storage: StorageLike | null, key: string): unknown {
  if (!storage) return undefined;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return undefined;
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function writeJson(storage: StorageLike | null, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or storage blocked.
  }
}

export function isValidItem(raw: unknown): raw is ItemData {
  if (!raw || typeof raw !== 'object') return false;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id) return false;
  if (typeof o.topic !== 'string' || !TOPIC_MAP.has(o.topic)) return false;
  if (typeof o.title !== 'string' || !o.title) return false;
  if (typeof o.summary !== 'string') return false;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score)) return false;
  if (!o.source || typeof o.source !== 'object') return false;
  const src = o.source as Record<string, unknown>;
  if (typeof src.name !== 'string' || typeof src.domain !== 'string') return false;
  if (typeof o.url !== 'string') return false;
  if (typeof o.publishedAt !== 'string' || typeof o.runAt !== 'string') return false;
  return true;
}

export function loadFollowed(storage: StorageLike | null = defaultStorage()): TopicId[] {
  const raw = readJson(storage, KEYS.followed);
  if (!Array.isArray(raw)) {
    return TOPICS.map((t) => t.id);
  }
  const valid = raw.filter((id): id is TopicId => typeof id === 'string' && TOPIC_MAP.has(id));
  // Keep explicit empty array (user turned all Topics off), but reset if all entries were corrupt.
  if (raw.length > 0 && valid.length === 0) {
    return TOPICS.map((t) => t.id);
  }
  return [...new Set(valid)];
}

export function saveFollowed(ids: readonly TopicId[], storage: StorageLike | null = defaultStorage()): void {
  writeJson(storage, KEYS.followed, ids);
}

export function loadSavedItems(storage: StorageLike | null = defaultStorage()): ItemData[] {
  const raw = readJson(storage, KEYS.saved);
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: ItemData[] = [];
  for (const entry of raw) {
    if (!isValidItem(entry) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    // Keep only allowlisted ADR 0004 fields.
    valid.push({
      id: entry.id,
      topic: entry.topic,
      title: entry.title,
      summary: entry.summary,
      score: entry.score,
      source: { name: entry.source.name, domain: entry.source.domain },
      url: entry.url,
      publishedAt: entry.publishedAt,
      runAt: entry.runAt,
    });
  }
  return valid;
}

export function saveSavedItems(items: readonly ItemData[], storage: StorageLike | null = defaultStorage()): void {
  writeJson(storage, KEYS.saved, items);
}

function validIsoOrNull(raw: unknown): string | null {
  return typeof raw === 'string' && Number.isFinite(Date.parse(raw)) ? raw : null;
}

export function loadVisit(storage: StorageLike | null = defaultStorage()): VisitState | null {
  const raw = readJson(storage, KEYS.visit);
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  // Old format only stored previousVisitAt and lastActiveAt; missing Run fields safely default to null.
  return {
    previousVisitAt: validIsoOrNull(o.previousVisitAt),
    previousSeenRunAt: validIsoOrNull(o.previousSeenRunAt),
    currentSeenRunAt: validIsoOrNull(o.currentSeenRunAt),
    lastActiveAt: validIsoOrNull(o.lastActiveAt),
  };
}

export function saveVisit(visit: VisitState, storage: StorageLike | null = defaultStorage()): void {
  writeJson(storage, KEYS.visit, visit);
}

export function loadTheme(storage: StorageLike | null = defaultStorage()): ThemePreference {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEYS.theme);
    if (raw === 'light' || raw === '"light"') return 'light';
    if (raw === 'dark' || raw === '"dark"') return 'dark';
    return null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: ThemePreference, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    if (theme === null) {
      storage.removeItem(KEYS.theme);
    } else {
      storage.setItem(KEYS.theme, theme);
    }
  } catch {
    // Ignored when storage is unavailable.
  }
}

export function isValidThreshold(raw: unknown): raw is Threshold {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 4 && raw <= 9;
}

export function loadThreshold(storage: StorageLike | null = defaultStorage()): Threshold {
  if (!storage) return DEFAULT_THRESHOLD;
  try {
    const raw = storage.getItem(KEYS.threshold);
    if (raw === null) return DEFAULT_THRESHOLD;
    const parsed: unknown = JSON.parse(raw);
    return isValidThreshold(parsed) ? parsed : DEFAULT_THRESHOLD;
  } catch {
    return DEFAULT_THRESHOLD;
  }
}

export function saveThreshold(threshold: Threshold, storage: StorageLike | null = defaultStorage()): void {
  writeJson(storage, KEYS.threshold, threshold);
}

export function loadScoreHint(storage: StorageLike | null = defaultStorage()): ScoreHintState | null {
  const raw = readJson(storage, KEYS.scoreHint);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.dontShowAgain !== 'boolean') return null;
  return {
    dontShowAgain: o.dontShowAgain,
    shownAt: validIsoOrNull(o.shownAt),
  };
}

export function saveScoreHint(state: ScoreHintState, storage: StorageLike | null = defaultStorage()): void {
  writeJson(storage, KEYS.scoreHint, state);
}
