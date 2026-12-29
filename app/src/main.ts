import './styles.css';
import { fetchTodayBundle, fetchTopicBundle } from './data.ts';
import { createIcon } from './icons.ts';
import {
  isValidThreshold,
  loadFollowed,
  loadSavedItems,
  loadScoreHint,
  loadTheme,
  loadThreshold,
  loadVisit,
  saveFollowed,
  saveSavedItems,
  saveScoreHint,
  saveTheme,
  saveThreshold,
  saveVisit,
} from './storage.ts';
import {
  buildTodayModel,
  buildTopicModel,
  formatCountdown,
  formatRelativeAge,
  isNewVisit,
  recordLoadedRun,
  resolveVisit,
  shouldOpenScoreHint,
} from './time.ts';
import {
  TOPIC_MAP,
  TOPICS,
  type ItemData,
  type MetaData,
  type Route,
  type ScoreHintState,
  type ThemePreference,
  type Threshold,
  type TodayData,
  type TodayModel,
  type TopicData,
  type TopicDef,
  type TopicId,
} from './types.ts';
import {
  computeDesktopGrid,
  createScoreHintDialog,
  renderChips,
  renderDayStrip,
  renderErrorView,
  renderHomeBands,
  renderHomeView,
  renderLoadingView,
  renderNav,
  renderSavedView,
  renderTopicBands,
  renderTopicView,
  topicCountText,
  waitingCopy,
} from './views.ts';

const REFETCH_STALE_MS = 5 * 60_000;
const TICK_MS = 60_000;

const viewEl = document.getElementById('view')!;
const tabsEl = document.getElementById('tabs')!;
const topNavEl = document.getElementById('top-nav')!;
const themeBtn = document.getElementById('theme-btn')!;

const phoneMQ = matchMedia('(max-width: 599px)');
const desktopMQ = matchMedia('(min-width: 1024px)');
const darkMQ = matchMedia('(prefers-color-scheme: dark)');

let themeOverride: ThemePreference = loadTheme();
let threshold: Threshold = loadThreshold();
let followed: TopicId[] = loadFollowed();
let savedItems: ItemData[] = loadSavedItems();
const initialStoredVisit = loadVisit();
const initialNow = new Date();
let startedNewVisit = isNewVisit(initialStoredVisit, initialNow);
let visit = resolveVisit(initialStoredVisit, initialNow);
saveVisit(visit);
let scoreHint: ScoreHintState | null = loadScoreHint();
let scoreHintAutoHandled = false;
let scoreHintOpener: HTMLElement | null = null;
let scoreHintOpenerKey: string | null = null;

const {
  dialog: scoreHintDialog,
  title: scoreHintTitle,
  checkbox: scoreHintCheckbox,
  closeBtn: scoreHintCloseBtn,
} = createScoreHintDialog();
document.body.appendChild(scoreHintDialog);

function isCurrentRouteReady(): boolean {
  const route = parseRoute();
  if (route.name === 'saved') return true;
  if (route.name === 'topic') return topicCache.has(route.topic.id);
  return todayEntry !== null;
}

function openScoreHintDialog(opener?: HTMLElement): void {
  if (scoreHintDialog.open) return;
  const active = document.activeElement;
  scoreHintOpener =
    opener ??
    (active instanceof HTMLElement && active !== document.body ? active : null);
  scoreHintOpenerKey = opener?.dataset.focusKey ?? captureFocusKey();
  scoreHintCheckbox.checked = Boolean(scoreHint?.dontShowAgain);
  if (!scoreHint || scoreHint.shownAt === null) {
    scoreHint = {
      dontShowAgain: Boolean(scoreHint?.dontShowAgain),
      shownAt: new Date().toISOString(),
    };
    saveScoreHint(scoreHint);
  }
  scoreHintAutoHandled = true;
  // Reserve the scrollbar width only while the modal locks scroll so non-scrolling pages never get a gutter strip.
  const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
  document.documentElement.style.setProperty('--scrollbar-comp', `${scrollbarWidth}px`);
  scoreHintDialog.showModal();
  const panel = scoreHintDialog.querySelector<HTMLElement>('.score-hint-panel');
  if (panel) panel.scrollTop = 0;
  // Focus the heading so small screens open at the top instead of scrolling to the bottom button.
  scoreHintTitle.focus({ preventScroll: true });
}

function maybeOpenScoreHint(): void {
  if (scoreHintAutoHandled || scoreHintDialog.open) return;
  if (!isCurrentRouteReady()) return;
  scoreHintAutoHandled = true;
  if (!shouldOpenScoreHint(scoreHint, startedNewVisit)) return;
  scoreHint = {
    dontShowAgain: false,
    shownAt: new Date().toISOString(),
  };
  saveScoreHint(scoreHint);
  openScoreHintDialog();
}

scoreHintCloseBtn.addEventListener('click', () => {
  scoreHintDialog.close();
});

scoreHintCheckbox.addEventListener('change', () => {
  scoreHint = {
    dontShowAgain: scoreHintCheckbox.checked,
    shownAt: scoreHint?.shownAt ?? new Date().toISOString(),
  };
  saveScoreHint(scoreHint);
});

scoreHintDialog.addEventListener('click', (event) => {
  if (event.target === scoreHintDialog) {
    scoreHintDialog.close();
  }
});

scoreHintDialog.addEventListener('close', () => {
  document.documentElement.style.removeProperty('--scrollbar-comp');
  const next: ScoreHintState = {
    dontShowAgain: scoreHintCheckbox.checked,
    shownAt: scoreHint?.shownAt ?? new Date().toISOString(),
  };
  if (scoreHint?.dontShowAgain !== next.dontShowAgain || scoreHint?.shownAt !== next.shownAt) {
    scoreHint = next;
    saveScoreHint(scoreHint);
  }
  const opener = scoreHintOpener;
  const openerKey = scoreHintOpenerKey;
  scoreHintOpener = null;
  scoreHintOpenerKey = null;
  if (opener && opener.isConnected) {
    opener.focus({ preventScroll: true });
  } else if (openerKey) {
    restoreFocusKey(openerKey);
  }
});

// Keep meta paired strictly with the Items from the same fetch so views never mix Runs.
interface TodayCacheEntry {
  meta: MetaData;
  data: TodayData;
  signature: string;
  fetchedAt: number;
  offline: boolean;
}
interface TopicCacheEntry {
  meta: MetaData;
  data: TopicData;
  signature: string;
  fetchedAt: number;
  offline: boolean;
}

let todayEntry: TodayCacheEntry | null = null;
let todayFailed = false;
let todayKnownStale = false;

const topicCache = new Map<TopicId, TopicCacheEntry>();
const topicFailed = new Set<TopicId>();
const digestOpenState = new Map<string, boolean>();

let ydayOpen: boolean | null = null;
let topicsOpen = false;
let lastModel: TodayModel | null = null;
let tickTimer: number | null = null;
let fetchSeq = 0;
let pendingRouteFocus = false;
let suppressChipFocusScroll = false;

function followedSet(): Set<TopicId> {
  return new Set(followed);
}

function savedSet(): Set<string> {
  return new Set(savedItems.map((it) => it.id));
}

function itemIndexById(id: string): ItemData | null {
  if (todayEntry) {
    const hit = todayEntry.data.items.find((it) => it.id === id);
    if (hit) return hit;
  }
  for (const entry of topicCache.values()) {
    const hit = entry.data.items.find((it) => it.id === id);
    if (hit) return hit;
  }
  return savedItems.find((it) => it.id === id) ?? null;
}

function newestRunInToday(meta: MetaData, data: TodayData): string | null {
  let maxMs = Date.parse(meta.lastRun);
  let maxIso = Number.isFinite(maxMs) ? new Date(maxMs).toISOString() : null;
  for (const item of data.items) {
    const ms = Date.parse(item.runAt);
    if (!Number.isFinite(ms)) continue;
    if (!Number.isFinite(maxMs) || ms > maxMs) {
      maxMs = ms;
      maxIso = new Date(ms).toISOString();
    }
  }
  return maxIso;
}

function captureFocusKey(): string | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return null;
  if (!viewEl.contains(active)) return null;
  return active.dataset.focusKey ?? null;
}

function restoreFocusKey(key: string | null): void {
  if (!key) return;
  const target = viewEl.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(key)}"]`);
  if (target) target.focus({ preventScroll: true });
}

function updateChipsFade(): void {
  const chips = document.getElementById('chips');
  const wrap = chips?.closest('.chips-wrap');
  if (!chips || !wrap) return;
  const maxScroll = chips.scrollWidth - chips.clientWidth;
  wrap.classList.toggle('has-scroll-left', chips.scrollLeft > 1);
  wrap.classList.toggle('has-scroll-right', maxScroll > 1 && chips.scrollLeft < maxScroll - 1);
}

function bindChipsScroll(): void {
  const chips = document.getElementById('chips');
  if (!chips) return;
  chips.addEventListener('scroll', updateChipsFade, { passive: true });
  chips.addEventListener('focusin', (event) => {
    if (suppressChipFocusScroll || phoneMQ.matches) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const chip = target.closest('.chip');
    if (chip instanceof HTMLElement) {
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });
  updateChipsFade();
}

function syncShowAllButtons(fSet: ReadonlySet<TopicId>): void {
  const allNow = fSet.size === TOPICS.length;
  const chipsWrap = document.getElementById('chips-wrap');
  if (chipsWrap) {
    const existingReset = chipsWrap.querySelector('.filter-reset-mobile');
    if (allNow && existingReset) existingReset.remove();
    if (!allNow && !existingReset) {
      const reset = document.createElement('button');
      reset.className = 'filter-reset-mobile';
      reset.type = 'button';
      reset.dataset.followAll = '';
      reset.dataset.focusKey = 'follow-all';
      reset.textContent = 'Show all';
      chipsWrap.append(reset);
    }
  }
  const headRight = document.getElementById('filter-head-right');
  if (headRight) {
    const existingHeadReset = headRight.querySelector('.filter-reset');
    if (allNow && existingHeadReset) existingHeadReset.remove();
    if (!allNow && !existingHeadReset) {
      const reset = document.createElement('button');
      reset.className = 'filter-reset';
      reset.type = 'button';
      reset.dataset.followAll = '';
      reset.dataset.focusKey = 'follow-all-head';
      reset.textContent = 'Show all';
      headRight.prepend(reset);
    }
  }
}

function placeThresholdForViewport(): void {
  const filter = viewEl.querySelector<HTMLElement>('#home .filter');
  if (!filter) return;
  const controlsRow = filter.querySelector<HTMLElement>('.controls-row');
  const thresholdEl = filter.querySelector<HTMLElement>('.threshold');
  if (!controlsRow || !thresholdEl) return;
  const focusedInside =
    document.activeElement instanceof HTMLElement && thresholdEl.contains(document.activeElement)
      ? document.activeElement
      : null;
  if (phoneMQ.matches) {
    if (thresholdEl.parentElement !== filter) filter.appendChild(thresholdEl);
  } else {
    if (thresholdEl.parentElement !== controlsRow) controlsRow.appendChild(thresholdEl);
  }
  if (focusedInside && document.activeElement !== focusedInside) {
    focusedInside.focus({ preventScroll: true });
  }
}

function rerenderPreservingView(update: () => void): void {
  const sx = window.scrollX;
  const sy = window.scrollY;
  const chipsBefore = document.getElementById('chips');
  const chipsScrollLeft = chipsBefore ? chipsBefore.scrollLeft : 0;
  const focusKey = captureFocusKey();
  update();
  window.scrollTo(sx, sy);
  const chipsAfter = document.getElementById('chips');
  if (chipsAfter) {
    chipsAfter.scrollLeft = chipsScrollLeft;
    updateChipsFade();
  }
  suppressChipFocusScroll = true;
  try {
    restoreFocusKey(focusKey);
  } finally {
    suppressChipFocusScroll = false;
  }
}

function parseRoute(): Route {
  const hash = location.hash.replace(/^#/, '') || '/';
  const match = hash.match(/^\/topic\/([a-z0-9-]+)$/);
  if (match && match[1]) {
    const topic = TOPIC_MAP.get(match[1]);
    if (topic) return { name: 'topic', topic };
  }
  if (hash === '/saved') return { name: 'saved' };
  return { name: 'home' };
}

function applyTheme(): void {
  const dark = themeOverride ? themeOverride === 'dark' : darkMQ.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  themeBtn.replaceChildren();
  themeBtn.appendChild(createIcon(dark ? 'sun' : 'moon', 20));
  const sr = document.createElement('span');
  sr.className = 'vh';
  sr.textContent = dark ? 'Switch to light theme' : 'Switch to dark theme';
  themeBtn.appendChild(sr);
}

function updateNav(route: Route): void {
  renderNav(tabsEl, route, savedItems.length, 'tabs');
  renderNav(topNavEl, route, savedItems.length, 'top');
}

function setDocumentTitle(route: Route): void {
  if (route.name === 'topic') {
    document.title = `${route.topic.name} \u2013 Past Seven`;
  } else if (route.name === 'saved') {
    document.title = 'Saved \u2013 Past Seven';
  } else {
    document.title = 'Past Seven';
  }
}

function effectiveYdayOpen(model: TodayModel): boolean {
  if (ydayOpen !== null) return ydayOpen;
  return model.noRunsToday;
}

function render(focusHeading: boolean): void {
  const route = parseRoute();
  const now = new Date();
  setDocumentTitle(route);
  updateNav(route);

  viewEl.replaceChildren();
  if (route.name === 'saved') {
    viewEl.appendChild(renderSavedView(savedItems, savedSet(), now));
  } else if (route.name === 'topic') {
    const cached = topicCache.get(route.topic.id);
    if (cached) {
      const model = buildTopicModel(cached.meta, cached.data, threshold, now);
      viewEl.appendChild(
        renderTopicView(route.topic, model, {
          followedIds: followedSet(),
          savedIds: savedSet(),
          threshold,
          digestOpenState,
          now,
          offline: cached.offline,
        }),
      );
    } else if (topicFailed.has(route.topic.id)) {
      viewEl.appendChild(renderErrorView(route.topic.name, true));
    } else {
      viewEl.appendChild(renderLoadingView(route.topic.name, true));
    }
  } else {
    if (todayEntry) {
      const model = buildTodayModel(
        todayEntry.meta,
        todayEntry.data.items,
        followedSet(),
        now,
        visit.previousVisitAt,
        visit.previousSeenRunAt,
        undefined,
        threshold,
      );
      lastModel = model;
      const open = effectiveYdayOpen(model);
      viewEl.appendChild(
        renderHomeView(model, {
          followedIds: followedSet(),
          savedIds: savedSet(),
          threshold,
          ydayOpen: open,
          topicsOpen,
          desktop: desktopMQ.matches,
          now,
          offline: todayEntry.offline,
        }),
      );
      bindChipsScroll();
    } else if (todayFailed) {
      viewEl.appendChild(renderErrorView('Today', false));
    } else {
      viewEl.appendChild(renderLoadingView('Today', false));
    }
  }

  if (focusHeading) {
    window.scrollTo(0, 0);
    const h1 = viewEl.querySelector('h1');
    if (h1 instanceof HTMLElement) h1.focus({ preventScroll: true });
    if (
      route.name === 'saved' ||
      (route.name === 'home' && todayEntry) ||
      (route.name === 'topic' && topicCache.has(route.topic.id))
    ) {
      pendingRouteFocus = false;
    }
  }
}

function refreshHomeBandsOnly(): void {
  if (!todayEntry) return;
  const now = new Date();
  const model = buildTodayModel(
    todayEntry.meta,
    todayEntry.data.items,
    followedSet(),
    now,
    visit.previousVisitAt,
    visit.previousSeenRunAt,
    undefined,
    threshold,
  );
  lastModel = model;
  const open = effectiveYdayOpen(model);
  const homeEl = document.getElementById('home');
  const bandsEl = document.getElementById('bands');
  if (homeEl && bandsEl) {
    homeEl.classList.toggle('has-yday-open', open && followed.length > 0 && Boolean(model.previousDay));
    bandsEl.replaceChildren(
      renderHomeBands(model, {
        followedIds: followedSet(),
        savedIds: savedSet(),
        threshold,
        ydayOpen: open,
        desktop: desktopMQ.matches,
        now,
      }),
    );
  }
}

function refreshTopicContentOnly(topic: TopicDef): void {
  const cached = topicCache.get(topic.id);
  if (!cached) return;
  const now = new Date();
  const model = buildTopicModel(cached.meta, cached.data, threshold, now);
  const countEl = document.getElementById('topic-count');
  if (countEl) {
    countEl.textContent = topicCountText(model.visibleCount, threshold);
  }
  const bandsEl = document.getElementById('topic-bands');
  if (bandsEl) {
    bandsEl.replaceChildren(
      renderTopicBands(topic, model, {
        savedIds: savedSet(),
        threshold,
        digestOpenState,
        now,
      }),
    );
  }
}

function refreshLiveClock(): void {
  const route = parseRoute();
  const now = new Date();

  if (route.name === 'home' && todayEntry) {
    const model = buildTodayModel(
      todayEntry.meta,
      todayEntry.data.items,
      followedSet(),
      now,
      visit.previousVisitAt,
      visit.previousSeenRunAt,
      undefined,
      threshold,
    );
    const dayChanged = lastModel !== null && lastModel.todayKey !== model.todayKey;
    const waitingStateChanged =
      lastModel !== null && lastModel.waitingRun?.waitingState !== model.waitingRun?.waitingState;
    if (dayChanged || waitingStateChanged) {
      rerenderPreservingView(() => render(false));
      return;
    }

    lastModel = model;
    const nowEl = document.getElementById('today-now');
    if (nowEl) {
      nowEl.replaceChildren();
      nowEl.appendChild(document.createTextNode(`${model.dateShort}, now `));
      const strong = document.createElement('strong');
      strong.textContent = model.nowHHMM;
      nowEl.appendChild(strong);
    }

    const stripWrap = viewEl.querySelector('.strip-wrap');
    if (stripWrap) {
      stripWrap.replaceWith(renderDayStrip(model, desktopMQ.matches, effectiveYdayOpen(model)));
    }
  }

  viewEl.querySelectorAll<HTMLElement>('[data-age-for]').forEach((el) => {
    const iso = el.dataset.ageFor;
    if (iso) el.textContent = formatRelativeAge(iso, now);
  });

  viewEl.querySelectorAll<HTMLElement>('[data-countdown-for]').forEach((el) => {
    const iso = el.dataset.countdownFor;
    if (!iso) return;
    const cd = formatCountdown(iso, now);
    el.textContent = cd.text;
    const note = viewEl.querySelector<HTMLElement>(`[data-waiting-note-for="${CSS.escape(iso)}"]`);
    const hhmm = note?.dataset.waitingHhmm ?? '';
    const day = note?.dataset.waitingDay ?? '';
    const noRunsNote = viewEl.querySelector<HTMLElement>('[data-no-runs-note]');
    const multiPrev = noRunsNote?.dataset.multiPrev === '1';
    const copy = waitingCopy(cd.state, hhmm, day ? ` ${day}` : '', multiPrev);
    const strong = el.previousElementSibling;
    if (strong instanceof HTMLElement) {
      strong.textContent = copy.heading;
    }
    if (note) {
      note.textContent = copy.note;
    }
    if (noRunsNote) {
      noRunsNote.replaceChildren();
      const lead = document.createElement('strong');
      lead.textContent = 'No Run yet today. ';
      noRunsNote.appendChild(lead);
      noRunsNote.appendChild(document.createTextNode(copy.noRunsTail));
    }
  });
}

function startTick(): void {
  stopTick();
  if (document.hidden) return;
  tickTimer = window.setInterval(() => {
    if (!document.hidden) refreshLiveClock();
  }, TICK_MS);
}

function stopTick(): void {
  if (tickTimer !== null) {
    window.clearInterval(tickTimer);
    tickTimer = null;
  }
}

async function loadCurrentRoute(opts: { force?: boolean; silent?: boolean } = {}): Promise<void> {
  const route = parseRoute();
  if (route.name === 'saved') return;

  const seq = ++fetchSeq;
  if (route.name === 'home') {
    const age = todayEntry ? Date.now() - todayEntry.fetchedAt : Infinity;
    if (!opts.force && !todayKnownStale && todayEntry && age < REFETCH_STALE_MS) return;
    const wasEmpty = !todayEntry;
    try {
      const res = await fetchTodayBundle();
      if (seq !== fetchSeq) return;
      const changed =
        !todayEntry || res.signature !== todayEntry.signature || res.offline !== todayEntry.offline;
      todayEntry = {
        meta: res.data.meta,
        data: res.data.today,
        signature: res.signature,
        fetchedAt: res.fetchedAt,
        offline: res.offline,
      };
      todayFailed = false;
      todayKnownStale = false;

      // Record the newest Run actually loaded onto Today for the Reader during this visit.
      const loadedRunIso = newestRunInToday(res.data.meta, res.data.today);
      const updatedVisit = recordLoadedRun(visit, loadedRunIso);
      if (updatedVisit !== visit) {
        visit = updatedVisit;
        saveVisit(visit);
      }

      if (changed && parseRoute().name === 'home') {
        if (opts.silent) {
          rerenderPreservingView(() => render(false));
        } else if (pendingRouteFocus && wasEmpty) {
          render(true);
        } else {
          rerenderPreservingView(() => render(false));
        }
      }
      if (parseRoute().name === 'home') maybeOpenScoreHint();
    } catch {
      if (seq !== fetchSeq) return;
      if (todayEntry) {
        if (!todayEntry.offline && parseRoute().name === 'home') {
          todayEntry.offline = true;
          rerenderPreservingView(() => render(false));
        }
      } else {
        todayFailed = true;
        if (parseRoute().name === 'home') render(false);
      }
    }
    return;
  }

  const topicId = route.topic.id;
  const cached = topicCache.get(topicId);
  if (!opts.force && cached && Date.now() - cached.fetchedAt < REFETCH_STALE_MS) return;
  const wasEmpty = !cached;
  try {
    const res = await fetchTopicBundle(topicId);
    if (seq !== fetchSeq) return;
    const changed = !cached || res.signature !== cached.signature || res.offline !== cached.offline;
    topicCache.set(topicId, {
      meta: res.data.meta,
      data: res.data.topic,
      signature: res.signature,
      fetchedAt: res.fetchedAt,
      offline: res.offline,
    });
    topicFailed.delete(topicId);

    // If this Topic fetch saw a newer Run than our cached Today bundle, mark Today stale so returning refetches it.
    if (todayEntry) {
      const topicRunMs = Date.parse(res.data.meta.lastRun);
      const todayRunMs = Date.parse(todayEntry.meta.lastRun);
      if (Number.isFinite(topicRunMs) && Number.isFinite(todayRunMs) && topicRunMs > todayRunMs) {
        todayKnownStale = true;
      }
    }

    if (changed && parseRoute().name === 'topic') {
      if (opts.silent) {
        rerenderPreservingView(() => render(false));
      } else if (pendingRouteFocus && wasEmpty) {
        render(true);
      } else {
        rerenderPreservingView(() => render(false));
      }
    }
    if (parseRoute().name === 'topic') maybeOpenScoreHint();
  } catch {
    if (seq !== fetchSeq) return;
    if (cached) {
      if (!cached.offline && parseRoute().name === 'topic') {
        cached.offline = true;
        rerenderPreservingView(() => render(false));
      }
    } else {
      topicFailed.add(topicId);
      if (parseRoute().name === 'topic') render(false);
    }
  }
}

function toggleFollow(id: TopicId): void {
  const idx = followed.indexOf(id);
  if (idx > -1) followed.splice(idx, 1);
  else followed.push(id);
  saveFollowed(followed);
}

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const btn = target.closest('button');
  if (!btn) return;

  if (btn.dataset.save) {
    const id = btn.dataset.save;
    const idx = savedItems.findIndex((it) => it.id === id);
    if (idx > -1) {
      savedItems.splice(idx, 1);
    } else {
      const found = itemIndexById(id);
      if (found) savedItems.unshift(found);
    }
    saveSavedItems(savedItems);
    const route = parseRoute();
    if (route.name === 'saved') {
      render(true);
      return;
    }
    const pressed = idx < 0;
    document.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((node) => {
      if (node.dataset.save === id) {
        node.setAttribute('aria-pressed', String(pressed));
      }
    });
    updateNav(route);
  } else if (btn.dataset.topic) {
    const topic = TOPIC_MAP.get(btn.dataset.topic);
    if (!topic) return;
    toggleFollow(topic.id);
    const fSet = followedSet();
    btn.setAttribute('aria-pressed', String(fSet.has(topic.id)));
    syncShowAllButtons(fSet);
    const fCount = document.getElementById('filter-count');
    if (fCount) fCount.textContent = `${fSet.size} of ${TOPICS.length}`;
    const fSum = document.getElementById('filter-toggle-summary');
    if (fSum) fSum.textContent = `${fSet.size} of ${TOPICS.length} Topics`;
    updateChipsFade();
    refreshHomeBandsOnly();
  } else if (btn.hasAttribute('data-filter-toggle')) {
    topicsOpen = !topicsOpen;
    btn.setAttribute('aria-expanded', String(topicsOpen));
    btn.closest('.filter')?.classList.toggle('open', topicsOpen);
    const act = document.getElementById('filter-toggle-action');
    if (act) act.textContent = topicsOpen ? 'Done' : 'Edit';
  } else if (btn.hasAttribute('data-follow-all')) {
    followed = TOPICS.map((t) => t.id);
    saveFollowed(followed);
    const fSet = followedSet();
    const chips = document.getElementById('chips');
    if (chips) chips.replaceChildren(renderChips(fSet));
    syncShowAllButtons(fSet);
    const fCount = document.getElementById('filter-count');
    if (fCount) fCount.textContent = `${followed.length} of ${TOPICS.length}`;
    const fSum = document.getElementById('filter-toggle-summary');
    if (fSum) fSum.textContent = `${followed.length} of ${TOPICS.length} Topics`;
    updateChipsFade();
    refreshHomeBandsOnly();
    const nextFocus =
      phoneMQ.matches && !topicsOpen
        ? document.querySelector<HTMLElement>('[data-filter-toggle]')
        : document.querySelector<HTMLElement>('.chip[data-topic]');
    nextFocus?.focus();
  } else if (btn.dataset.follow) {
    const topic = TOPIC_MAP.get(btn.dataset.follow);
    if (!topic) return;
    toggleFollow(topic.id);
    const isFollowed = followedSet().has(topic.id);
    btn.dataset.following = String(isFollowed);
    const label = btn.querySelector('.follow-label');
    if (label) label.textContent = isFollowed ? 'Following' : 'Follow';
    else btn.textContent = isFollowed ? 'Following' : 'Follow';
  } else if (btn.hasAttribute('data-digest-toggle')) {
    const open = btn.getAttribute('aria-expanded') === 'true';
    const nextOpen = !open;
    const key = btn.dataset.digestToggle;
    if (key) digestOpenState.set(key, nextOpen);
    btn.setAttribute('aria-expanded', String(nextOpen));
    btn.closest('.run-digest')?.classList.toggle('open', nextOpen);
  } else if (btn.hasAttribute('data-yday')) {
    const current = lastModel ? effectiveYdayOpen(lastModel) : Boolean(ydayOpen);
    ydayOpen = !current;
    btn.setAttribute('aria-expanded', String(ydayOpen));
    const ydayEl = btn.closest('.yday');
    ydayEl?.classList.toggle('open', ydayOpen);
    const tl = ydayEl?.closest('.timeline');
    tl?.classList.toggle('has-yday-open', ydayOpen);
    const homeEl = document.getElementById('home');
    if (homeEl && lastModel) {
      homeEl.classList.toggle('has-yday-open', ydayOpen && followed.length > 0 && Boolean(lastModel.previousDay));
      const stripWrap = homeEl.querySelector('.strip-wrap');
      if (stripWrap) {
        stripWrap.replaceWith(renderDayStrip(lastModel, desktopMQ.matches, ydayOpen));
      }
      homeEl.style.setProperty('--day-cols', computeDesktopGrid(lastModel, ydayOpen).dayCols);
    }
  } else if (btn.hasAttribute('data-score-hint-open')) {
    openScoreHintDialog(btn);
  } else if (btn.hasAttribute('data-retry')) {
    const route = parseRoute();
    if (route.name === 'home') todayFailed = false;
    else if (route.name === 'topic') topicFailed.delete(route.topic.id);
    render(false);
    void loadCurrentRoute({ force: true });
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement) || !target.hasAttribute('data-threshold')) return;
  const parsed = Number(target.value);
  if (!isValidThreshold(parsed) || parsed === threshold) return;
  threshold = parsed;
  saveThreshold(threshold);
  const route = parseRoute();
  if (route.name === 'home') {
    refreshHomeBandsOnly();
  } else if (route.name === 'topic') {
    refreshTopicContentOnly(route.topic);
  }
});

themeBtn.addEventListener('click', () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  themeOverride = isDark ? 'light' : 'dark';
  saveTheme(themeOverride);
  applyTheme();
});

darkMQ.addEventListener('change', () => {
  themeOverride = null;
  saveTheme(null);
  applyTheme();
});

window.addEventListener('resize', updateChipsFade, { passive: true });

phoneMQ.addEventListener('change', () => {
  placeThresholdForViewport();
  updateChipsFade();
});

desktopMQ.addEventListener('change', () => {
  if (parseRoute().name === 'home' && todayEntry) {
    rerenderPreservingView(() => {
      refreshHomeBandsOnly();
      if (lastModel) {
        const stripWrap = viewEl.querySelector('.strip-wrap');
        stripWrap?.replaceWith(renderDayStrip(lastModel, desktopMQ.matches, effectiveYdayOpen(lastModel)));
      }
    });
  }
});

window.addEventListener('hashchange', () => {
  pendingRouteFocus = true;
  render(true);
  maybeOpenScoreHint();
  void loadCurrentRoute();
});

window.addEventListener('online', () => {
  void loadCurrentRoute({ force: true, silent: true });
});

window.addEventListener('offline', () => {
  const route = parseRoute();
  if (route.name === 'home' && todayEntry && !todayEntry.offline) {
    todayEntry.offline = true;
    rerenderPreservingView(() => render(false));
  } else if (route.name === 'topic') {
    const cached = topicCache.get(route.topic.id);
    if (cached && !cached.offline) {
      cached.offline = true;
      rerenderPreservingView(() => render(false));
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopTick();
    visit = { ...visit, lastActiveAt: new Date().toISOString() };
    saveVisit(visit);
    return;
  }
  const prevVisit = visit;
  const now = new Date();
  const visitStarted = isNewVisit(prevVisit, now);
  visit = resolveVisit(prevVisit, now);
  saveVisit(visit);
  if (visitStarted && !scoreHintDialog.open) {
    startedNewVisit = true;
    scoreHintAutoHandled = false;
  }
  const visitChanged =
    visit.previousVisitAt !== prevVisit.previousVisitAt ||
    visit.previousSeenRunAt !== prevVisit.previousSeenRunAt;
  if (visitChanged && parseRoute().name === 'home' && todayEntry) {
    rerenderPreservingView(() => render(false));
  } else {
    refreshLiveClock();
  }
  if (visitStarted) maybeOpenScoreHint();
  startTick();
  void loadCurrentRoute({ silent: true });
});

// Register service worker without forcing a reload while reading.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .catch(() => {
        // Offline or private context where SW registration is unavailable.
      });
  });
}

applyTheme();
render(false);
maybeOpenScoreHint();
startTick();
void loadCurrentRoute();
