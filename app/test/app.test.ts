import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import {
  buildTodayModel,
  buildTopicModel,
  formatCountdown,
  isNewVisit,
  isRunNew,
  localDayRunSlots,
  recordLoadedRun,
  resolveVisit,
  safeHttpUrl,
  shouldOpenScoreHint,
  skyForHour,
} from '../src/time.ts';
import {
  loadFollowed,
  loadSavedItems,
  loadScoreHint,
  loadTheme,
  loadThreshold,
  loadVisit,
  saveFollowed,
  saveSavedItems,
  saveScoreHint,
  saveThreshold,
  type StorageLike,
} from '../src/storage.ts';
import { TOPICS, type ItemData, type MetaData, type TopicData } from '../src/types.ts';

function makeItem(overrides: Partial<ItemData> = {}): ItemData {
  return {
    id: overrides.id ?? 'item-1',
    topic: overrides.topic ?? 'politics-policy',
    title: overrides.title ?? 'Headline',
    summary: overrides.summary ?? 'Short summary.',
    score: overrides.score ?? 8.0,
    source: overrides.source ?? { name: 'Example', domain: 'example.com' },
    url: overrides.url ?? 'https://example.com/story',
    publishedAt: overrides.publishedAt ?? '2026-12-28T12:00:00Z',
    runAt: overrides.runAt ?? '2026-12-28T16:00:00Z',
  };
}

const allTopics = new Set(TOPICS.map((t) => t.id));

test('localDayRunSlots converts UTC Runs for Asia/Kolkata, UTC, and America/Los_Angeles', () => {
  const meta: MetaData = {
    cadenceHours: 8,
    lastRun: '2026-12-28T16:00:00Z',
    nextRun: '2026-12-29T00:00:00Z',
  };
  const now = new Date('2026-12-28T17:00:00Z');

  const utcSlots = localDayRunSlots(meta, now, 'UTC');
  assert.deepEqual(
    utcSlots.map((s) => s.hhmm),
    ['00:00', '08:00', '16:00'],
  );

  const istSlots = localDayRunSlots(meta, now, 'Asia/Kolkata');
  assert.deepEqual(
    istSlots.map((s) => s.hhmm),
    ['05:30', '13:30', '21:30'],
  );
  assert.equal(istSlots[0]?.status, 'past');
  assert.equal(istSlots[1]?.status, 'past');
  assert.equal(istSlots[2]?.status, 'current');

  // 2026-12-28T17:00Z is 2026-12-28 09:00 PST (UTC-8).
  const laSlots = localDayRunSlots(meta, now, 'America/Los_Angeles');
  assert.deepEqual(
    laSlots.map((s) => s.hhmm),
    ['00:00', '08:00', '16:00'],
  );
  assert.deepEqual(
    laSlots.map((s) => s.iso),
    ['2026-12-28T08:00:00.000Z', '2026-12-28T16:00:00.000Z', '2026-12-29T00:00:00.000Z'],
  );
});

test('localDayRunSlots handles non-8 cadence and DST change days', () => {
  const sixHourMeta: MetaData = {
    cadenceHours: 6,
    lastRun: '2026-12-28T12:00:00Z',
    nextRun: '2026-12-28T18:00:00Z',
  };
  const sixSlots = localDayRunSlots(sixHourMeta, new Date('2026-12-28T13:00:00Z'), 'UTC');
  assert.deepEqual(
    sixSlots.map((s) => s.hhmm),
    ['00:00', '06:00', '12:00', '18:00'],
  );

  // Spring forward in America/Los_Angeles (2026-03-08: 02:00 PST jumps to 03:00 PDT).
  const springMeta: MetaData = {
    cadenceHours: 8,
    lastRun: '2026-03-08T16:00:00Z',
    nextRun: '2026-03-09T00:00:00Z',
  };
  const springSlots = localDayRunSlots(
    springMeta,
    new Date('2026-03-08T18:00:00Z'),
    'America/Los_Angeles',
  );
  assert.deepEqual(
    springSlots.map((s) => s.hhmm),
    ['00:00', '09:00', '17:00'],
  );

  // Fall back in America/Los_Angeles (2026-11-01: 02:00 PDT falls back to 01:00 PST).
  const fallMeta: MetaData = {
    cadenceHours: 6,
    lastRun: '2026-11-01T18:00:00Z',
    nextRun: '2026-11-02T00:00:00Z',
  };
  const fallSlots = localDayRunSlots(
    fallMeta,
    new Date('2026-11-01T20:00:00Z'),
    'America/Los_Angeles',
  );
  assert.deepEqual(
    fallSlots.map((s) => s.hhmm),
    ['04:00', '10:00', '16:00', '22:00'],
  );
});

test('skyForHour maps local hour boundaries accurately', () => {
  assert.equal(skyForHour(0), 'night');
  assert.equal(skyForHour(7), 'night');
  assert.equal(skyForHour(8), 'morn');
  assert.equal(skyForHour(15), 'morn');
  assert.equal(skyForHour(16), 'dusk');
  assert.equal(skyForHour(23), 'dusk');
});

test('resolveVisit tracks loaded Run separately from visit clock time and keeps 30-minute rule', () => {
  // First visit at 08:05Z while only the 00:00Z Run is published.
  let visit = resolveVisit(null, new Date('2026-12-28T08:05:00Z'));
  assert.equal(visit.previousVisitAt, null);
  assert.equal(visit.previousSeenRunAt, null);
  visit = recordLoadedRun(visit, '2026-12-28T00:00:00Z');
  assert.equal(visit.currentSeenRunAt, '2026-12-28T00:00:00.000Z');

  // Quick reload 15 minutes later keeps the same visit boundary.
  const quickReload = resolveVisit(visit, new Date('2026-12-28T08:20:00Z'));
  assert.equal(quickReload.previousVisitAt, null);
  assert.equal(quickReload.previousSeenRunAt, null);
  assert.equal(quickReload.currentSeenRunAt, '2026-12-28T00:00:00.000Z');

  // Returning at 10:00Z (>30m later) after the 08:00Z Run published:
  // 08:00Z is earlier than clock time 08:20Z, but newer than seen Run 00:00Z, so it MUST be new.
  const newVisit = resolveVisit(quickReload, new Date('2026-12-28T10:00:00Z'));
  assert.equal(newVisit.previousVisitAt, '2026-12-28T08:20:00.000Z');
  assert.equal(newVisit.previousSeenRunAt, '2026-12-28T00:00:00.000Z');
  assert.equal(isRunNew('2026-12-28T00:00:00Z', newVisit.previousSeenRunAt), false);
  assert.equal(isRunNew('2026-12-28T08:00:00Z', newVisit.previousSeenRunAt), true);

  const meta: MetaData = {
    cadenceHours: 8,
    lastRun: '2026-12-28T08:00:00Z',
    nextRun: '2026-12-28T16:00:00Z',
  };
  const items = [
    makeItem({ id: 'a', runAt: '2026-12-28T00:00:00Z' }),
    makeItem({ id: 'b', runAt: '2026-12-28T08:00:00Z' }),
  ];
  const withHere = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-28T10:00:00Z'),
    newVisit.previousVisitAt,
    newVisit.previousSeenRunAt,
    'UTC',
  );
  assert.equal(withHere.showHere, true);
  assert.equal(withHere.hereInsertBeforeIndex, 1);
  assert.equal(withHere.newCount, 1);
  assert.equal(withHere.previousVisitHHMM, '08:20');

  // Recording the 08:00Z Run then returning >30m later with no new Run marks both seen and hides marker.
  const loadedSecond = recordLoadedRun(newVisit, '2026-12-28T08:00:00Z');
  const thirdVisit = resolveVisit(loadedSecond, new Date('2026-12-28T11:00:00Z'));
  const allSeen = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-28T11:00:00Z'),
    thirdVisit.previousVisitAt,
    thirdVisit.previousSeenRunAt,
    'UTC',
  );
  assert.equal(allSeen.showHere, false);
  assert.equal(allSeen.runs.every((r) => r.seen), true);

  // First ever visit hides marker.
  const firstEver = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-28T10:00:00Z'),
    null,
    null,
    'UTC',
  );
  assert.equal(firstEver.showHere, false);
});

test('formatCountdown uses a 90-minute grace window before calling a Run late', () => {
  const future = formatCountdown('2026-12-29T00:00:00Z', new Date('2026-12-28T23:59:40Z'));
  assert.equal(future.state, 'upcoming');
  assert.equal(future.late, false);
  assert.equal(future.text, 'in 1m');

  const atSlot = formatCountdown('2026-12-29T00:00:00Z', new Date('2026-12-29T00:00:00Z'));
  assert.equal(atSlot.state, 'running');
  assert.equal(atSlot.late, false);
  assert.equal(atSlot.text, 'Expected soon');

  const insideGrace = formatCountdown('2026-12-29T00:00:00Z', new Date('2026-12-29T01:29:59Z'));
  assert.equal(insideGrace.state, 'running');
  assert.equal(insideGrace.late, false);
  assert.equal(insideGrace.text, 'Expected soon');

  const atLateBoundary = formatCountdown('2026-12-29T00:00:00Z', new Date('2026-12-29T01:30:00Z'));
  assert.equal(atLateBoundary.state, 'late');
  assert.equal(atLateBoundary.late, true);
  assert.equal(atLateBoundary.text, 'Late by 1h 30m');

  const late = formatCountdown('2026-12-29T00:00:00Z', new Date('2026-12-29T02:15:00Z'));
  assert.equal(late.state, 'late');
  assert.equal(late.late, true);
  assert.equal(late.text, 'Late by 2h 15m');
});

test('buildTodayModel handles no Run yet today, grace window, and stale Runs older than yesterday', () => {
  const meta: MetaData = {
    cadenceHours: 8,
    lastRun: '2026-12-28T16:00:00Z',
    nextRun: '2026-12-29T00:00:00Z',
  };
  const items = [makeItem({ id: 'y', runAt: '2026-12-28T16:00:00Z' })];

  const duringGrace = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-29T00:45:00Z'),
    null,
    null,
    'Asia/Kolkata',
  );
  assert.equal(duringGrace.noRunsToday, true);
  assert.equal(duringGrace.waitingRun?.waitingState, 'running');

  const afterGrace = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-29T05:40:00Z'),
    null,
    null,
    'Asia/Kolkata',
  );
  assert.equal(afterGrace.noRunsToday, true);
  assert.equal(afterGrace.waitingRun?.waitingState, 'late');
  assert.equal(afterGrace.previousDay?.isYesterday, true);
  assert.equal(afterGrace.previousDay?.heading, 'Yesterday');

  const stale = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-31T05:40:00Z'),
    null,
    null,
    'UTC',
  );
  assert.equal(stale.noRunsToday, true);
  assert.equal(stale.previousDay?.isYesterday, false);
  assert.equal(stale.previousDay?.heading, 'Mon 28 Dec');
});

test('Yesterday groups all Runs from the previous local day in Asia/Kolkata with mixed count', () => {
  // Now: 2026-12-29T02:30Z = 2026-12-29 08:00 IST.
  // Runs:
  //   2026-12-28T08:00Z = 2026-12-28 13:30 IST (Yesterday, seen)
  //   2026-12-28T16:00Z = 2026-12-28 21:30 IST (Yesterday, new)
  //   2026-12-29T00:00Z = 2026-12-29 05:30 IST (Today, new)
  const meta: MetaData = {
    cadenceHours: 8,
    lastRun: '2026-12-29T00:00:00Z',
    nextRun: '2026-12-29T08:00:00Z',
  };
  const items = [
    makeItem({ id: 'y1', runAt: '2026-12-28T08:00:00Z' }),
    makeItem({ id: 'y2', runAt: '2026-12-28T08:00:00Z' }),
    makeItem({ id: 'y3', runAt: '2026-12-28T16:00:00Z' }),
    makeItem({ id: 't1', runAt: '2026-12-29T00:00:00Z' }),
  ];

  const mixed = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-29T02:30:00Z'),
    '2026-12-28T10:00:00Z',
    '2026-12-28T08:00:00Z',
    'Asia/Kolkata',
  );
  assert.equal(mixed.runs.length, 1);
  assert.equal(mixed.runs[0]?.hhmm, '05:30');
  assert.equal(mixed.showHere, false);
  assert.equal(mixed.previousDay?.isYesterday, true);
  assert.equal(mixed.previousDay?.heading, 'Yesterday');
  assert.deepEqual(
    mixed.previousDay?.runs.map((r) => [r.hhmm, r.seen, r.items.length]),
    [
      ['21:30', false, 1],
      ['13:30', true, 2],
    ],
  );
  assert.equal(mixed.previousDay?.totalItems, 3);
  assert.equal(mixed.previousDay?.newItems, 1);
  assert.equal(mixed.previousDay?.countLabel, '3 Items, 1 new');

  // All seen case
  const allSeen = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-29T02:30:00Z'),
    '2026-12-28T18:00:00Z',
    '2026-12-28T16:00:00Z',
    'Asia/Kolkata',
  );
  assert.equal(allSeen.previousDay?.countLabel, '3 Items, seen');

  // All new case
  const allNew = buildTodayModel(
    meta,
    items,
    allTopics,
    new Date('2026-12-29T02:30:00Z'),
    null,
    null,
    'Asia/Kolkata',
  );
  assert.equal(allNew.previousDay?.countLabel, '3 Items, new');

  // No Run from a previous local day -> no disclosure.
  const onlyToday = buildTodayModel(
    meta,
    [makeItem({ id: 't1', runAt: '2026-12-29T00:00:00Z' })],
    allTopics,
    new Date('2026-12-29T02:30:00Z'),
    null,
    null,
    'Asia/Kolkata',
  );
  assert.equal(onlyToday.previousDay, null);
});

test('safeHttpUrl allows only http and https URLs', () => {
  assert.equal(safeHttpUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.equal(safeHttpUrl('http://example.com/'), 'http://example.com/');
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(safeHttpUrl('ftp://example.com/file'), null);
  assert.equal(safeHttpUrl('not a url'), null);
  assert.equal(safeHttpUrl(''), null);
});

test('storage helpers survive old visit format, corrupt, missing, and throwing localStorage', () => {
  const map = new Map<string, string>([
    ['p7.followed', '{not json'],
    ['p7.savedItems', '[{"bad": true}]'],
    ['p7.visit', JSON.stringify({ previousVisitAt: '2026-12-28T06:00:00Z', lastActiveAt: '2026-12-28T08:05:00Z' })],
    ['p7.theme', 'purple'],
  ]);
  const storage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };

  assert.equal(loadFollowed(storage).length, TOPICS.length);
  assert.deepEqual(loadSavedItems(storage), []);
  assert.equal(loadTheme(storage), null);

  // Old p7.visit format loads safely with null Run fields.
  const oldVisit = loadVisit(storage);
  assert.deepEqual(oldVisit, {
    previousVisitAt: '2026-12-28T06:00:00Z',
    previousSeenRunAt: null,
    currentSeenRunAt: null,
    lastActiveAt: '2026-12-28T08:05:00Z',
  });
  assert.equal(isRunNew('2026-12-28T08:00:00Z', oldVisit?.previousSeenRunAt ?? null), true);

  // Explicit empty followed list stays empty.
  saveFollowed([], storage);
  assert.deepEqual(loadFollowed(storage), []);

  // All-invalid followed ids reset to defaults.
  storage.setItem('p7.followed', JSON.stringify(['unknown-topic']));
  assert.equal(loadFollowed(storage).length, TOPICS.length);

  const throwing: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(loadFollowed(throwing).length, TOPICS.length);
  assert.deepEqual(loadSavedItems(throwing), []);
  assert.equal(loadVisit(throwing), null);
  assert.equal(loadTheme(throwing), null);
  assert.equal(loadThreshold(throwing), 7);
  assert.equal(loadScoreHint(throwing), null);
  assert.doesNotThrow(() => saveFollowed(['technology'], throwing));
  assert.doesNotThrow(() => saveThreshold(5, throwing));
  assert.doesNotThrow(() => saveScoreHint({ dontShowAgain: true, shownAt: '2026-12-29T10:00:00Z' }, throwing));
});

test('loadThreshold validates whole steps 4..9 and falls back to 7 on missing or corrupt values', () => {
  const map = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };

  // Missing falls back to 7.
  assert.equal(loadThreshold(storage), 7);

  // Every valid whole step round-trips.
  for (const valid of [4, 5, 6, 7, 8, 9] as const) {
    saveThreshold(valid, storage);
    assert.equal(loadThreshold(storage), valid);
  }

  // Corrupt, out-of-range, fractional, and non-numeric values fall back to 7.
  for (const bad of ['', 'abc', '3', '10', '0', '-4', '7.5', '6.9', '"7"', 'null', 'true', '{}', '[7]']) {
    map.set('p7.threshold', bad);
    assert.equal(loadThreshold(storage), 7, `expected fallback for ${JSON.stringify(bad)}`);
  }
});

test('Threshold filters Items at exact boundary, keeps counts matching lists, and ignores Saved Items', () => {
  const meta: MetaData = {
    cadenceHours: 8,
    lastRun: '2026-12-29T08:00:00Z',
    nextRun: '2026-12-29T16:00:00Z',
  };
  const items: ItemData[] = [
    makeItem({ id: 'y-low', topic: 'science', score: 6.9, runAt: '2026-12-28T16:00:00Z' }),
    makeItem({ id: 'y-exact', topic: 'science', score: 7.0, runAt: '2026-12-28T16:00:00Z' }),
    makeItem({ id: 't0-low', topic: 'technology', score: 4.0, runAt: '2026-12-29T00:00:00Z' }),
    makeItem({ id: 't0-mid', topic: 'technology', score: 6.9, runAt: '2026-12-29T00:00:00Z' }),
    makeItem({ id: 't8-exact', topic: 'research', score: 7.0, runAt: '2026-12-29T08:00:00Z' }),
    makeItem({ id: 't8-high', topic: 'research', score: 8.5, runAt: '2026-12-29T08:00:00Z' }),
    makeItem({ id: 't8-unfollowed', topic: 'sports', score: 5.0, runAt: '2026-12-29T08:00:00Z' }),
  ];
  const followed = new Set(TOPICS.filter((t) => t.id !== 'sports').map((t) => t.id));
  const now = new Date('2026-12-29T10:00:00Z');
  const prevVisit = '2026-12-29T01:00:00Z';
  const prevSeen = '2026-12-29T00:00:00Z';

  // At default 7: 7.0 passes, 6.9 is hidden, seen state is per Run.
  const at7 = buildTodayModel(meta, items, followed, now, prevVisit, prevSeen, 'UTC', 7);
  assert.deepEqual(at7.previousDay?.runs[0]?.items.map((i) => i.id), ['y-exact']);
  assert.equal(at7.previousDay?.totalItems, 1);
  assert.equal(at7.previousDay?.runs[0]?.hiddenByThreshold, 1);
  assert.equal(at7.runs[0]?.items.length, 0);
  assert.equal(at7.runs[0]?.hiddenByThreshold, 2);
  assert.equal(at7.runs[0]?.seen, true);
  assert.deepEqual(at7.runs[1]?.items.map((i) => i.id), ['t8-exact', 't8-high']);
  assert.equal(at7.runs[1]?.hiddenByThreshold, 0); // unfollowed sports item is excluded from hidden count
  assert.equal(at7.runs[1]?.seen, false);
  assert.equal(at7.newCount, at7.runs[1]?.items.length);
  assert.equal(at7.showHere, true);

  // At 4: 4.0 passes, all counts match lists, seen state and showHere stay identical.
  const at4 = buildTodayModel(meta, items, followed, now, prevVisit, prevSeen, 'UTC', 4);
  assert.equal(at4.previousDay?.totalItems, 2);
  assert.equal(at4.runs[0]?.items.length, 2);
  assert.equal(at4.runs[0]?.hiddenByThreshold, 0);
  assert.equal(at4.runs[0]?.seen, true);
  assert.equal(at4.runs[1]?.items.length, 2);
  assert.equal(at4.runs[1]?.seen, false);
  assert.equal(at4.newCount, 2);
  assert.equal(at4.showHere, true);

  // At 9: no items pass, hiddenByThreshold reports exact counts, seen state unchanged.
  const at9 = buildTodayModel(meta, items, followed, now, prevVisit, prevSeen, 'UTC', 9);
  assert.equal(at9.previousDay?.totalItems, 0);
  assert.equal(at9.previousDay?.runs[0]?.hiddenByThreshold, 2);
  assert.equal(at9.runs[0]?.items.length, 0);
  assert.equal(at9.runs[0]?.hiddenByThreshold, 2);
  assert.equal(at9.runs[0]?.seen, true);
  assert.equal(at9.runs[1]?.items.length, 0);
  assert.equal(at9.runs[1]?.hiddenByThreshold, 2);
  assert.equal(at9.runs[1]?.seen, false);
  assert.equal(at9.newCount, 0);
  assert.equal(at9.showHere, true);

  // Topic Feed model preserves Digest even when Threshold 9 hides all Items.
  const topicData: TopicData = {
    topic: 'research',
    items: [
      makeItem({ id: 'r1', topic: 'research', score: 7.0, runAt: '2026-12-29T08:00:00Z' }),
      makeItem({ id: 'r2', topic: 'research', score: 8.5, runAt: '2026-12-29T08:00:00Z' }),
      makeItem({ id: 'r3', topic: 'research', score: 5.5, runAt: '2026-12-29T08:00:00Z' }),
    ],
    digests: [{ runAt: '2026-12-29T08:00:00Z', text: 'Two papers posted.' }],
  };
  const topicAt9 = buildTopicModel(meta, topicData, 9, now, 'UTC');
  assert.equal(topicAt9.visibleCount, 0);
  assert.equal(topicAt9.rawCount, 3);
  assert.equal(topicAt9.runs[0]?.items.length, 0);
  assert.equal(topicAt9.runs[0]?.hiddenByThreshold, 3);
  assert.equal(topicAt9.runs[0]?.digest, 'Two papers posted.');

  const topicAt7 = buildTopicModel(meta, topicData, 7, now, 'UTC');
  assert.equal(topicAt7.visibleCount, 2);
  assert.equal(topicAt7.runs[0]?.items.length, 2);
  assert.equal(topicAt7.runs[0]?.hiddenByThreshold, 1);

  // Saved Items storage ignores Threshold completely (items below 7 remain saved and returned).
  const map = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  const lowItem = makeItem({ id: 'low-saved', score: 4.2 });
  saveThreshold(9, storage);
  saveSavedItems([lowItem], storage);
  assert.equal(loadThreshold(storage), 9);
  assert.deepEqual(loadSavedItems(storage).map((i) => i.id), ['low-saved']);
});

test('Research is the eleventh Topic directly after Science and existing followed choices stay intact', () => {
  assert.equal(TOPICS.length, 11);
  assert.equal(TOPICS[1]?.id, 'science');
  assert.equal(TOPICS[2]?.id, 'research');
  assert.equal(TOPICS[2]?.name, 'Research');
  assert.equal(TOPICS[2]?.index, 2);
  assert.equal(TOPICS[10]?.index, 10);

  const oldTen = TOPICS.filter((t) => t.id !== 'research').map((t) => t.id);
  const map = new Map<string, string>([['p7.followed', JSON.stringify(oldTen)]]);
  const storage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  const loaded = loadFollowed(storage);
  assert.equal(loaded.length, 10);
  assert.equal(loaded.includes('research'), false);
});

test('loadScoreHint and saveScoreHint validate stored state and survive missing, corrupt, and blocked storage', () => {
  const map = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };

  // Missing falls back to null.
  assert.equal(loadScoreHint(storage), null);

  // Valid round-trips.
  saveScoreHint({ dontShowAgain: false, shownAt: '2026-12-29T10:00:00.000Z' }, storage);
  assert.deepEqual(loadScoreHint(storage), {
    dontShowAgain: false,
    shownAt: '2026-12-29T10:00:00.000Z',
  });

  saveScoreHint({ dontShowAgain: true, shownAt: '2026-12-29T10:05:00.000Z' }, storage);
  assert.deepEqual(loadScoreHint(storage), {
    dontShowAgain: true,
    shownAt: '2026-12-29T10:05:00.000Z',
  });

  // Invalid shownAt normalizes to null while preserving a valid boolean choice.
  map.set('p7.scoreHint', JSON.stringify({ dontShowAgain: true, shownAt: 'not-a-date' }));
  assert.deepEqual(loadScoreHint(storage), { dontShowAgain: true, shownAt: null });

  map.set('p7.scoreHint', JSON.stringify({ dontShowAgain: false }));
  assert.deepEqual(loadScoreHint(storage), { dontShowAgain: false, shownAt: null });

  // Corrupt or non-object values fall back to null.
  for (const bad of ['', '{bad', 'null', 'true', 'false', '1', '"true"', '[]', '{}', '{"dontShowAgain":"yes"}']) {
    map.set('p7.scoreHint', bad);
    assert.equal(loadScoreHint(storage), null, `expected null for ${JSON.stringify(bad)}`);
  }

  // Blocked storage returns null and never throws.
  const blocked: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(loadScoreHint(blocked), null);
  assert.doesNotThrow(() => saveScoreHint({ dontShowAgain: true, shownAt: null }, blocked));
});

test('shouldOpenScoreHint follows first visit, existing Reader, same-visit reload, new visit, and saved choice', () => {
  const shown = { dontShowAgain: false, shownAt: '2026-12-29T10:00:00.000Z' };
  const dismissed = { dontShowAgain: true, shownAt: '2026-12-29T10:00:00.000Z' };

  // First visit (no saved choice).
  assert.equal(shouldOpenScoreHint(null, true), true);
  // Existing Reader mid-visit with no saved choice still sees it once.
  assert.equal(shouldOpenScoreHint(null, false), true);
  // Seen without checking, plain reload within same visit: stay closed.
  assert.equal(shouldOpenScoreHint(shown, false), false);
  // Seen without checking, new visit (>30m away): open again.
  assert.equal(shouldOpenScoreHint(shown, true), true);
  // Checked "Do not show again": never opens by itself again.
  assert.equal(shouldOpenScoreHint(dismissed, false), false);
  assert.equal(shouldOpenScoreHint(dismissed, true), false);
  assert.equal(shouldOpenScoreHint({ dontShowAgain: true, shownAt: null }, true), false);

  // Matches the existing 30-minute visit gap rule.
  const prevVisit = {
    previousVisitAt: null,
    previousSeenRunAt: null,
    currentSeenRunAt: null,
    lastActiveAt: '2026-12-29T10:00:00.000Z',
  };
  assert.equal(isNewVisit(null, new Date('2026-12-29T10:00:00.000Z')), true);
  assert.equal(isNewVisit(prevVisit, new Date('2026-12-29T10:30:00.000Z')), false);
  assert.equal(isNewVisit(prevVisit, new Date('2026-12-29T10:30:00.001Z')), true);
});

test('phone and tablet media queries stay aligned between styles.css, main.ts, and views.ts', () => {
  const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const views = fs.readFileSync(new URL('../src/views.ts', import.meta.url), 'utf8');

  const phoneMatch = main.match(/phoneMQ\s*=\s*matchMedia\('\(max-width:\s*(\d+)px\)'\)/);
  const viewsMatch = views.match(/matchMedia\('\(min-width:\s*(\d+)px\)'\)/);
  assert.ok(phoneMatch, 'phoneMQ max-width query missing in main.ts');
  assert.ok(viewsMatch, 'tablet min-width query missing in views.ts');

  const maxW = Number(phoneMatch[1]);
  const minW = Number(viewsMatch[1]);
  assert.equal(minW, maxW + 1, 'max-width and min-width queries must meet without a gap');
  assert.match(css, new RegExp(`@media\\s*\\(max-width:\\s*${maxW}px\\)`));
  assert.match(css, new RegExp(`@media\\s*\\(min-width:\\s*${minW}px\\)`));
});
