import { isValidItem } from './storage.ts';
import type { DigestData, ItemData, MetaData, TodayData, TopicData, TopicId } from './types.ts';

function normalizeBaseUrl(): string {
  const raw = import.meta.env.VITE_DATA_URL;
  const base = typeof raw === 'string' && raw.trim() ? raw.trim() : '/data/';
  return base.endsWith('/') ? base : `${base}/`;
}

export const DATA_BASE_URL = normalizeBaseUrl();
export const DATA_CACHE_NAME = 'pastseven-data';

export interface FetchResult<T> {
  data: T;
  signature: string;
  fetchedAt: number;
  offline: boolean;
}

function parseMeta(raw: unknown): MetaData | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.cadenceHours !== 'number' || !Number.isFinite(o.cadenceHours)) return null;
  if (typeof o.lastRun !== 'string' || !Number.isFinite(Date.parse(o.lastRun))) return null;
  if (typeof o.nextRun !== 'string' || !Number.isFinite(Date.parse(o.nextRun))) return null;
  return { cadenceHours: o.cadenceHours, lastRun: o.lastRun, nextRun: o.nextRun };
}

function sanitizeItem(raw: unknown): ItemData | null {
  if (!isValidItem(raw)) return null;
  return {
    id: raw.id,
    topic: raw.topic,
    title: raw.title,
    summary: raw.summary,
    score: raw.score,
    source: { name: raw.source.name, domain: raw.source.domain },
    url: raw.url,
    publishedAt: raw.publishedAt,
    runAt: raw.runAt,
  };
}

function parseItems(raw: unknown): ItemData[] | null {
  if (!Array.isArray(raw)) return null;
  const out: ItemData[] = [];
  for (const entry of raw) {
    const item = sanitizeItem(entry);
    if (item) out.push(item);
  }
  return out;
}

function parseDigests(raw: unknown): DigestData[] {
  if (!Array.isArray(raw)) return [];
  const out: DigestData[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const o = entry as Record<string, unknown>;
    if (typeof o.runAt !== 'string' || !Number.isFinite(Date.parse(o.runAt))) continue;
    if (typeof o.text !== 'string' || !o.text.trim()) continue;
    out.push({ runAt: o.runAt, text: o.text });
  }
  return out;
}

function parseToday(raw: unknown): TodayData | null {
  if (!raw || typeof raw !== 'object') return null;
  const items = parseItems((raw as Record<string, unknown>).items);
  if (!items) return null;
  return { items };
}

function parseTopic(raw: unknown, expectedId: TopicId): TopicData | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const items = parseItems(o.items);
  if (!items) return null;
  const digests = parseDigests(o.digests);
  return { topic: expectedId, items, digests };
}

async function cacheResponseText(url: string, text: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(DATA_CACHE_NAME);
    const cacheKey = new URL(url, window.location.href).href;
    await cache.put(
      cacheKey,
      new Response(text, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
    );
  } catch {
    // Blocked or unavailable Cache Storage must not fail an online fetch.
  }
}

class HttpStatusError extends Error {
  readonly status: number;

  constructor(status: number, path: string) {
    super(`HTTP ${status} loading ${path}`);
    this.status = status;
  }
}

async function fetchJsonText(path: string): Promise<{ text: string; offline: boolean }> {
  const url = `${DATA_BASE_URL}${path}`;
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new HttpStatusError(res.status, path);
  }
  const text = await res.text();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  // Populate Cache Storage directly so offline reload works after the very first visit,
  // even before the service worker controls the page.
  if (!offline) {
    await cacheResponseText(url, text);
  }
  return { text, offline };
}

export async function fetchTodayBundle(): Promise<FetchResult<{ meta: MetaData; today: TodayData }>> {
  const [metaRes, todayRes] = await Promise.all([
    fetchJsonText('meta.json'),
    fetchJsonText('today.json'),
  ]);
  const meta = parseMeta(JSON.parse(metaRes.text));
  const today = parseToday(JSON.parse(todayRes.text));
  if (!meta || !today) {
    throw new Error('Published Feed data has an unexpected format.');
  }
  return {
    data: { meta, today },
    signature: `${metaRes.text}\n${todayRes.text}`,
    fetchedAt: Date.now(),
    offline: metaRes.offline || todayRes.offline,
  };
}

export async function fetchTopicBundle(
  topicId: TopicId,
): Promise<FetchResult<{ meta: MetaData; topic: TopicData }>> {
  const [metaRes, topicRes] = await Promise.all([
    fetchJsonText('meta.json'),
    fetchJsonText(`topics/${encodeURIComponent(topicId)}.json`).catch((err: unknown) => {
      // A newly added Topic has no JSON file until the next Run publishes one.
      if (err instanceof HttpStatusError && err.status === 404) {
        return null;
      }
      throw err;
    }),
  ]);
  const meta = parseMeta(JSON.parse(metaRes.text));
  if (!meta) {
    throw new Error('Published Topic data has an unexpected format.');
  }
  if (topicRes === null) {
    return {
      data: { meta, topic: { topic: topicId, items: [], digests: [] } },
      signature: `${metaRes.text}\n404`,
      fetchedAt: Date.now(),
      offline: metaRes.offline,
    };
  }
  const topic = parseTopic(JSON.parse(topicRes.text), topicId);
  if (!topic) {
    throw new Error('Published Topic data has an unexpected format.');
  }
  return {
    data: { meta, topic },
    signature: `${metaRes.text}\n${topicRes.text}`,
    fetchedAt: Date.now(),
    offline: metaRes.offline || topicRes.offline,
  };
}
