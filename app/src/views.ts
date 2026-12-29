import { createIcon } from './icons.ts';
import {
  formatCountdown,
  formatRelativeAge,
  safeHttpUrl,
  skyForIso,
  dayLabelFor,
  formatHHMM,
} from './time.ts';
import {
  THRESHOLD_OPTIONS,
  TOPIC_MAP,
  TOPICS,
  type ItemData,
  type Route,
  type Threshold,
  type TodayModel,
  type TodayRunEntry,
  type TopicDef,
  type TopicId,
  type TopicModel,
} from './types.ts';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function heading(level: number, className?: string): HTMLHeadingElement {
  const clamped = Math.max(1, Math.min(6, level));
  const tag = `h${clamped}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  return el(tag, className);
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function byScoreDesc(a: ItemData, b: ItemData): number {
  return b.score - a.score;
}

function renderItem(
  item: ItemData,
  opts: {
    savedIds: ReadonlySet<string>;
    seen?: boolean;
    context?: boolean;
    now: Date;
  },
): HTMLLIElement {
  const sky = skyForIso(item.runAt);
  const cls = `item${opts.seen ? ' is-seen' : ''}${opts.context ? ` sky-${sky}` : ''}`;
  const li = el('li', cls);

  const scoreP = el('p', 'score');
  scoreP.appendChild(el('span', 'vh', 'Score '));
  scoreP.appendChild(document.createTextNode(item.score.toFixed(1)));
  li.appendChild(scoreP);

  const body = el('div');
  const safeUrl = safeHttpUrl(item.url);
  if (safeUrl) {
    const a = el('a', 'headline');
    a.href = safeUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    a.dataset.focusKey = `headline:${item.id}`;
    a.appendChild(document.createTextNode(item.title));
    a.appendChild(el('span', 'vh', `, opens ${item.source.domain} in a new tab`));
    body.appendChild(a);
  } else {
    body.appendChild(el('span', 'headline is-unlinked', item.title));
  }

  if (item.summary) {
    body.appendChild(el('p', 'summary', item.summary));
  }

  const metaP = el('p', 'meta');
  const srcSpan = el('span', 'src', item.source.domain);
  if (safeUrl) srcSpan.appendChild(createIcon('ext', 14));
  metaP.appendChild(srcSpan);

  if (opts.context) {
    const d = new Date(item.runAt);
    const day = dayLabelFor(item.runAt, opts.now);
    const tagText = Number.isNaN(d.getTime())
      ? 'Saved Run'
      : `${formatHHMM(d)} Run, ${day.label}`;
    metaP.appendChild(el('span', 'tag', tagText));
    const topic = TOPIC_MAP.get(item.topic);
    if (topic) {
      const topicLink = el('a', undefined, topic.name);
      topicLink.href = `#/topic/${topic.id}`;
      topicLink.dataset.focusKey = `saved-topic:${item.id}`;
      metaP.appendChild(topicLink);
    }
  }
  body.appendChild(metaP);
  li.appendChild(body);

  const saveBtn = el('button', 'save');
  saveBtn.type = 'button';
  saveBtn.dataset.save = item.id;
  saveBtn.dataset.focusKey = `save:${item.id}`;
  saveBtn.setAttribute('aria-pressed', String(opts.savedIds.has(item.id)));
  saveBtn.appendChild(el('span', 'vh', `Save: ${item.title}`));
  saveBtn.appendChild(createIcon('mark', 20));
  li.appendChild(saveBtn);

  return li;
}

export function waitingCopy(
  state: 'upcoming' | 'running' | 'late',
  hhmm: string,
  daySuffix: string,
  multiplePrevious = false,
): { heading: string; note: string; noRunsTail: string } {
  const latestPhrase = multiplePrevious ? 'the latest Runs' : 'the latest Run';
  if (state === 'running') {
    return {
      heading: 'Run, under way',
      note: `The ${hhmm} Run is under way. Its Items are expected soon.`,
      noRunsTail: `The ${hhmm} Run is under way and its Items are expected soon. Showing ${latestPhrase} below.`,
    };
  }
  if (state === 'late') {
    return {
      heading: 'Run, late',
      note: `The ${hhmm} Run has not arrived yet. Older Items remain available.`,
      noRunsTail: `The ${hhmm} Run is late. Showing ${latestPhrase} below.`,
    };
  }
  return {
    heading: 'Run, not yet',
    note: `Nothing newer than this yet. The next Items arrive with the ${hhmm} Run${daySuffix}.`,
    noRunsTail: `The next Run is expected at ${hhmm}${daySuffix}. Showing ${latestPhrase} below.`,
  };
}

export function topicCountText(visibleCount: number, threshold: Threshold): string {
  const base = `${plural(visibleCount, 'Item')} scoring ${threshold} or more, last 30 days`;
  return threshold < 7 ? `${base} (below 7 kept for 7 days)` : base;
}

function renderThresholdControl(threshold: Threshold, extraClass?: string): HTMLElement {
  const wrap = el('div', extraClass ? `threshold ${extraClass}` : 'threshold');
  const label = el('label', 'threshold-label', 'Show');
  label.htmlFor = 'threshold-select';
  wrap.appendChild(label);

  const controls = el('div', 'threshold-controls');
  const selectWrap = el('span', 'threshold-select-wrap');
  const select = el('select', 'threshold-select num');
  select.id = 'threshold-select';
  select.dataset.threshold = '';
  select.dataset.focusKey = 'threshold';
  for (const value of THRESHOLD_OPTIONS) {
    const opt = el('option', undefined, `Score ${value} and up`);
    opt.value = String(value);
    opt.selected = value === threshold;
    select.appendChild(opt);
  }
  selectWrap.appendChild(select);
  selectWrap.appendChild(createIcon('down', 16));
  controls.appendChild(selectWrap);

  const infoBtn = el('button', 'threshold-info');
  infoBtn.type = 'button';
  infoBtn.dataset.scoreHintOpen = '';
  infoBtn.dataset.focusKey = 'score-hint';
  infoBtn.setAttribute('aria-haspopup', 'dialog');
  infoBtn.setAttribute('aria-controls', 'score-hint-dialog');
  infoBtn.appendChild(createIcon('info', 20));
  infoBtn.appendChild(el('span', 'vh', 'How Scores work'));
  controls.appendChild(infoBtn);

  wrap.appendChild(controls);
  return wrap;
}

const SCORE_SCALE_ROWS: readonly (readonly [string, string])[] = [
  ['9 to 10', 'Rare, leads the news worldwide'],
  ['7 to 8', 'Real news of a normal day'],
  ['5 to 6', 'Smaller or local news'],
  ['4', 'Minor news, such as reactions and previews'],
  ['Below 4', 'Not shown'],
];

export function createScoreHintDialog(): {
  dialog: HTMLDialogElement;
  title: HTMLHeadingElement;
  checkbox: HTMLInputElement;
  closeBtn: HTMLButtonElement;
} {
  const dialog = el('dialog', 'score-hint-dialog');
  dialog.id = 'score-hint-dialog';
  dialog.setAttribute('aria-labelledby', 'score-hint-title');

  const panel = el('div', 'score-hint-panel');
  const title = el('h2', 'score-hint-title', 'How Scores work');
  title.id = 'score-hint-title';
  title.tabIndex = -1;
  panel.appendChild(title);

  panel.appendChild(
    el(
      'p',
      'score-hint-lead',
      'AI gives each Item a Score from 0 to 10 for how worth knowing it is today.',
    ),
  );

  const dl = el('dl', 'score-hint-scale num');
  for (const [range, desc] of SCORE_SCALE_ROWS) {
    const row = el('div', 'score-hint-row');
    row.appendChild(el('dt', undefined, range));
    row.appendChild(el('dd', undefined, desc));
    dl.appendChild(row);
  }
  panel.appendChild(dl);

  panel.appendChild(
    el(
      'p',
      'score-hint-body',
      '7 is the default Threshold. Change it to see more or fewer Items; it stays on this device.',
    ),
  );

  panel.appendChild(el('p', 'score-hint-note', 'AI Scores can be wrong'));

  const actions = el('div', 'score-hint-actions');
  const checkLabel = el('label', 'score-hint-check');
  const checkbox = el('input');
  checkbox.type = 'checkbox';
  checkbox.id = 'score-hint-dismiss';
  checkLabel.appendChild(checkbox);
  checkLabel.appendChild(el('span', undefined, 'Do not show again'));
  actions.appendChild(checkLabel);

  const closeBtn = el('button', 'btn score-hint-close', 'Got it');
  closeBtn.type = 'button';
  actions.appendChild(closeBtn);

  panel.appendChild(actions);
  dialog.appendChild(panel);
  return { dialog, title, checkbox, closeBtn };
}

function renderRunBand(
  run: TodayRunEntry,
  opts: {
    now: Date;
    savedIds: ReadonlySet<string>;
    threshold: Threshold;
    group?: boolean;
    feed?: boolean;
    small?: boolean;
    level?: number;
    digest?: string | null;
    digestOpen?: boolean;
    digestKey?: string;
    digestPanelId?: string;
    emptyNote?: string;
  },
): HTMLElement {
  const level = opts.level ?? 2;
  const cls =
    `band sky-${run.sky}` +
    (run.isWaiting ? ' is-waiting' : '') +
    (opts.small ? ' is-small' : '');
  const section = el('section', cls);
  section.dataset.runIso = run.iso;

  const head = el('div', 'band-head');
  const h = heading(level, 'band-time');
  const timeEl = el('time', undefined, run.hhmm);
  timeEl.dateTime = run.iso;
  h.appendChild(timeEl);
  h.appendChild(el('span', 'vh', ` Run, ${run.dayLabel}`));
  head.appendChild(h);

  const dataP = el('p', 'band-data');
  if (run.isWaiting) {
    const countdown = formatCountdown(run.iso, opts.now);
    const daySuffix = run.isToday ? '' : ` ${run.dayLabel}`;
    const copy = waitingCopy(countdown.state, run.hhmm, daySuffix);
    dataP.appendChild(el('strong', undefined, copy.heading));
    const cdSpan = el('span', undefined, countdown.text);
    cdSpan.dataset.countdownFor = run.iso;
    dataP.appendChild(cdSpan);
    head.appendChild(dataP);
    section.appendChild(head);

    const noteEl = el('p', 'band-note', copy.note);
    noteEl.dataset.waitingNoteFor = run.iso;
    noteEl.dataset.waitingHhmm = run.hhmm;
    noteEl.dataset.waitingDay = run.isToday ? '' : run.dayLabel;
    section.appendChild(noteEl);
    return section;
  }

  const first = opts.feed
    ? `Run, ${run.dayLabel}`
    : `${plural(run.items.length, 'Item')}${run.seen ? ', seen' : ', new'}`;
  dataP.appendChild(el('strong', undefined, first));
  const ageSpan = el('span', undefined, formatRelativeAge(run.iso, opts.now));
  ageSpan.dataset.ageFor = run.iso;
  dataP.appendChild(ageSpan);
  head.appendChild(dataP);
  section.appendChild(head);

  if (opts.feed && opts.digest) {
    const open = Boolean(opts.digestOpen);
    const panelId = opts.digestPanelId ?? `digest-${run.iso.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    const wrap = el('div', `run-digest${open ? ' open' : ''}`);
    const dh = heading(level + 1);
    const btn = el('button', 'run-digest-toggle');
    btn.type = 'button';
    btn.dataset.digestToggle = opts.digestKey ?? '';
    btn.dataset.focusKey = `digest:${opts.digestKey ?? run.iso}`;
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-controls', panelId);
    btn.appendChild(el('span', 'run-digest-label', 'Digest'));
    btn.appendChild(el('span', 'run-digest-meta', 'Scores 7 and up'));
    btn.appendChild(createIcon('down', 16));
    dh.appendChild(btn);
    wrap.appendChild(dh);

    const collapse = el('div', 'run-digest-collapse');
    collapse.id = panelId;
    const inner = el('div');
    inner.appendChild(el('p', 'run-digest-body', opts.digest));
    collapse.appendChild(inner);
    wrap.appendChild(collapse);
    section.appendChild(wrap);
  }

  if (!run.items.length) {
    const msg =
      run.hiddenByThreshold > 0
        ? `No Items at ${opts.threshold} or more. Lower the Score to see ${run.hiddenByThreshold}.`
        : (opts.emptyNote ??
          (opts.feed
            ? opts.digest
              ? 'No Items for this Topic in this Run.'
              : 'No new Items for this Topic in this Run, so there is no Digest.'
            : 'No Items from your Followed Topics in this Run.'));
    section.appendChild(el('p', opts.feed ? 'band-note run-empty-note' : 'band-note is-padded', msg));
    return section;
  }

  if (opts.group) {
    const groupsWrap = el('div', 'band-groups');
    for (const topic of TOPICS) {
      const mine = run.items.filter((it) => it.topic === topic.id).sort(byScoreDesc);
      if (!mine.length) continue;
      const groupDiv = el('div', `group${mine.length > 1 ? ' is-multi' : ''}`);
      const gh = heading(level + 1);
      const tLink = el('a', 'topic-link');
      tLink.href = `#/topic/${topic.id}`;
      tLink.dataset.focusKey = `topic-link:${run.iso}:${topic.id}`;
      tLink.appendChild(document.createTextNode(topic.name));
      tLink.appendChild(el('span', 'vh', ', open Feed'));
      tLink.appendChild(createIcon('chev', 16));
      gh.appendChild(tLink);
      groupDiv.appendChild(gh);

      const ul = el('ul');
      for (const item of mine) {
        ul.appendChild(renderItem(item, { savedIds: opts.savedIds, seen: run.seen, now: opts.now }));
      }
      groupDiv.appendChild(ul);
      groupsWrap.appendChild(groupDiv);
    }
    section.appendChild(groupsWrap);
    return section;
  }

  const ul = el('ul', opts.feed ? 'feed-items' : undefined);
  for (const item of [...run.items].sort(byScoreDesc)) {
    ul.appendChild(renderItem(item, { savedIds: opts.savedIds, seen: run.seen, now: opts.now }));
  }
  section.appendChild(ul);
  return section;
}

function renderHereMarker(model: TodayModel): HTMLElement {
  const div = el('div', 'here');
  div.setAttribute('role', 'note');
  const p = el('p', 'here-text');
  const whenText = model.previousVisitDayNote
    ? `You were here ${model.previousVisitDayNote} at ${model.previousVisitHHMM}`
    : `You were here at ${model.previousVisitHHMM}`;
  p.appendChild(el('strong', undefined, whenText));

  const sub = el('span');
  sub.appendChild(document.createTextNode(`${plural(model.newCount, 'new Item')} `));
  sub.appendChild(el('span', 'only-stack', 'above'));
  sub.appendChild(el('span', 'only-row', 'to the right'));
  sub.appendChild(document.createTextNode(', the rest you have seen'));
  p.appendChild(sub);
  div.appendChild(p);
  return div;
}

function renderPreviousDisclosure(
  model: TodayModel,
  open: boolean,
  savedIds: ReadonlySet<string>,
  threshold: Threshold,
  now: Date,
): HTMLElement | null {
  if (!model.previousDay) return null;
  const { runs, heading: labelText, countLabel } = model.previousDay;
  const section = el('section', `yday${open ? ' open' : ''}`);

  const h2 = el('h2');
  const btn = el('button', 'yday-btn');
  btn.type = 'button';
  btn.dataset.yday = '';
  btn.dataset.focusKey = 'yday-toggle';
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-controls', 'yday-body');
  btn.appendChild(el('span', 'label', labelText));
  btn.appendChild(el('span', 'data', countLabel));
  btn.appendChild(createIcon('down', 16));
  h2.appendChild(btn);
  section.appendChild(h2);

  const collapse = el('div', 'collapse');
  collapse.id = 'yday-body';
  const inner = el('div', 'yday-stack');
  // Newest first, top to bottom at every width.
  for (const run of runs) {
    inner.appendChild(
      renderRunBand(run, {
        now,
        savedIds,
        threshold,
        group: true,
        level: 3,
        small: true,
      }),
    );
  }
  collapse.appendChild(inner);
  section.appendChild(collapse);
  return section;
}

export function computeDesktopGrid(
  model: TodayModel,
  ydayOpen: boolean,
): { dayCols: string; alignedSlotCols: number[] | null } {
  const parts: string[] = [];
  if (model.previousDay) {
    if (model.noRunsToday && ydayOpen) {
      parts.push('minmax(0, 1.8fr)');
    } else {
      parts.push(ydayOpen ? 'var(--yday-open)' : 'var(--yday-closed)');
    }
  }

  const runColIndices: number[] = [];
  const arrivedWeight = ydayOpen ? '1fr' : '1.15fr';
  for (let i = 0; i < model.runs.length; i++) {
    if (model.showHere && i === model.hereInsertBeforeIndex) {
      parts.push('var(--here-col)');
    }
    parts.push(`minmax(0, ${arrivedWeight})`);
    runColIndices.push(parts.length);
  }

  if (model.waitingRun) {
    const waitingTrack =
      model.runs.length === 0
        ? model.previousDay && ydayOpen
          ? 'minmax(var(--wait-min), 0.7fr)'
          : 'minmax(0, 1fr)'
        : model.runs.length >= 4
          ? 'minmax(160px, 0.75fr)'
          : 'minmax(var(--wait-min), 0.56fr)';
    parts.push(waitingTrack);
    if (model.waitingRun.isToday) {
      runColIndices.push(parts.length);
    }
  }

  // Align the day strip directly to --day-cols only when today's columns match today's slots 1:1.
  const displayedTodayIsos = [
    ...model.runs.map((r) => r.iso),
    ...(model.waitingRun && model.waitingRun.isToday ? [model.waitingRun.iso] : []),
  ];
  const matchesSlots =
    displayedTodayIsos.length === model.slots.length &&
    displayedTodayIsos.every((iso, idx) => iso === model.slots[idx]?.iso);

  return {
    dayCols: parts.join(' '),
    alignedSlotCols: matchesSlots ? runColIndices : null,
  };
}

export function renderDayStrip(
  model: TodayModel,
  desktop: boolean,
  ydayOpen: boolean,
): HTMLElement {
  const wrap = el('div', 'strip-wrap');
  wrap.setAttribute('aria-hidden', 'true');
  const { alignedSlotCols } = computeDesktopGrid(model, ydayOpen);
  if (desktop && alignedSlotCols) {
    wrap.classList.add('is-aligned');
  }

  const strip = el('div', 'strip');
  const labels = el('div', 'strip-labels num');

  model.slots.forEach((slot, idx) => {
    const seg = el('span', `sky-${slot.sky}`);
    if (slot.status === 'past') {
      seg.classList.add('past');
    } else if (slot.status === 'current') {
      seg.classList.add('part');
      seg.style.setProperty('--p', `${slot.progressPct.toFixed(2)}%`);
      const nowDot = el('span', 'strip-now');
      seg.appendChild(nowDot);
    }

    const lbl = el('span', undefined, slot.hhmm);

    if (desktop && alignedSlotCols) {
      const col = alignedSlotCols[idx]!;
      const prevCol = idx > 0 ? alignedSlotCols[idx - 1]! : null;
      const nextCol = idx < alignedSlotCols.length - 1 ? alignedSlotCols[idx + 1]! : null;
      seg.style.gridColumn = String(col);
      lbl.style.gridColumn = String(col);
      if (nextCol === col + 1) seg.classList.add('is-joined-left');
      if (prevCol === col - 1) seg.classList.add('is-joined-right');
    }

    strip.appendChild(seg);
    labels.appendChild(lbl);
  });

  wrap.appendChild(strip);
  wrap.appendChild(labels);
  return wrap;
}

function createShowAllButton(className: string, focusKey: string): HTMLButtonElement {
  const reset = el('button', className, 'Show all');
  reset.type = 'button';
  reset.dataset.followAll = '';
  reset.dataset.focusKey = focusKey;
  return reset;
}

export function renderChips(followedIds: ReadonlySet<TopicId>): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const topic of TOPICS) {
    const btn = el('button', 'chip');
    btn.type = 'button';
    btn.dataset.topic = topic.id;
    btn.dataset.focusKey = `chip:${topic.id}`;
    btn.setAttribute('aria-pressed', String(followedIds.has(topic.id)));
    btn.textContent = topic.name;
    frag.appendChild(btn);
  }
  return frag;
}

export function renderHomeBands(
  model: TodayModel,
  opts: {
    followedIds: ReadonlySet<TopicId>;
    savedIds: ReadonlySet<string>;
    threshold: Threshold;
    ydayOpen: boolean;
    desktop: boolean;
    now: Date;
  },
): DocumentFragment {
  const frag = document.createDocumentFragment();
  if (!opts.followedIds.size) {
    const empty = el('div', 'empty');
    empty.appendChild(el('h2', undefined, 'No Followed Topics'));
    empty.appendChild(
      el(
        'p',
        undefined,
        'Every Topic is switched off, so there is nothing to show. Turn a Topic back on above, or follow all eleven.',
      ),
    );
    const btn = el('button', 'btn', 'Follow all Topics');
    btn.type = 'button';
    btn.dataset.followAll = '';
    btn.dataset.focusKey = 'follow-all';
    empty.appendChild(btn);
    frag.appendChild(empty);
    return frag;
  }

  if (model.noRunsToday) {
    const multiPrev = (model.previousDay?.runs.length ?? 0) > 1;
    const notice = el('p', 'no-runs-note');
    notice.dataset.noRunsNote = '';
    notice.dataset.multiPrev = multiPrev ? '1' : '';
    notice.appendChild(el('strong', undefined, 'No Run yet today. '));
    const tail = model.waitingRun
      ? waitingCopy(
          model.waitingRun.waitingState ?? 'upcoming',
          model.waitingRun.hhmm,
          model.waitingRun.isToday ? '' : ` ${model.waitingRun.dayLabel}`,
          multiPrev,
        ).noRunsTail
      : multiPrev
        ? 'Showing the latest Runs below.'
        : 'Showing the latest arrived Run below.';
    notice.appendChild(document.createTextNode(tail));
    frag.appendChild(notice);
  }

  const timeline = el(
    'div',
    `timeline` +
      (opts.ydayOpen && model.previousDay ? ' has-yday-open' : '') +
      (model.noRunsToday ? ' is-no-runs-today' : ''),
  );

  const prevEl = renderPreviousDisclosure(model, opts.ydayOpen, opts.savedIds, opts.threshold, opts.now);
  const runEls = model.runs.map((run) =>
    renderRunBand(run, { now: opts.now, savedIds: opts.savedIds, threshold: opts.threshold, group: true }),
  );
  const hereEl = model.showHere ? renderHereMarker(model) : null;
  const waitingEl = model.waitingRun
    ? renderRunBand(model.waitingRun, { now: opts.now, savedIds: opts.savedIds, threshold: opts.threshold })
    : null;

  // Match DOM and keyboard tab order to visual order on both sides of 1024px.
  if (opts.desktop) {
    if (prevEl) timeline.appendChild(prevEl);
    for (let i = 0; i < runEls.length; i++) {
      if (hereEl && i === model.hereInsertBeforeIndex) {
        timeline.appendChild(hereEl);
      }
      timeline.appendChild(runEls[i]!);
    }
    if (waitingEl) timeline.appendChild(waitingEl);
  } else {
    if (waitingEl) timeline.appendChild(waitingEl);
    for (let i = runEls.length - 1; i >= 0; i--) {
      timeline.appendChild(runEls[i]!);
      if (hereEl && i === model.hereInsertBeforeIndex) {
        timeline.appendChild(hereEl);
      }
    }
    if (prevEl) timeline.appendChild(prevEl);
  }

  frag.appendChild(timeline);

  const end = el('p', 'end timeline-end');
  end.appendChild(createIcon('end', 20));
  const endSpan = el('span');
  endSpan.appendChild(el('strong', undefined, 'That\u2019s today.'));
  endSpan.appendChild(
    document.createTextNode(
      opts.threshold < 7
        ? ' Older Items stay in each Topic\u2019s Feed for 30 days (7 days if below 7).'
        : ' Older Items stay in each Topic\u2019s Feed for 30 days.',
    ),
  );
  end.appendChild(endSpan);
  frag.appendChild(end);
  return frag;
}

export function renderHomeView(
  model: TodayModel,
  opts: {
    followedIds: ReadonlySet<TopicId>;
    savedIds: ReadonlySet<string>;
    threshold: Threshold;
    ydayOpen: boolean;
    topicsOpen: boolean;
    desktop: boolean;
    now: Date;
    offline: boolean;
  },
): HTMLElement {
  const { dayCols } = computeDesktopGrid(model, opts.ydayOpen);
  const home = el(
    'div',
    `home${opts.ydayOpen && opts.followedIds.size && model.previousDay ? ' has-yday-open' : ''}`,
  );
  home.id = 'home';
  home.style.setProperty('--day-cols', dayCols);

  const today = el('div', 'today');
  const row = el('div', 'today-row');
  const h1 = el('h1', undefined, 'Today');
  h1.tabIndex = -1;
  h1.dataset.focusKey = 'view-h1';
  row.appendChild(h1);

  const nowP = el('p', 'today-now num');
  nowP.id = 'today-now';
  nowP.appendChild(document.createTextNode(`${model.dateShort}, now `));
  nowP.appendChild(el('strong', undefined, model.nowHHMM));
  row.appendChild(nowP);
  today.appendChild(row);

  if (opts.offline) {
    const off = el('p', 'status-note');
    off.setAttribute('role', 'status');
    off.appendChild(el('strong', undefined, 'Offline. '));
    off.appendChild(document.createTextNode('Showing the last loaded Feed from this device.'));
    today.appendChild(off);
  }

  today.appendChild(renderDayStrip(model, opts.desktop, opts.ydayOpen));
  home.appendChild(today);

  const countText = `${opts.followedIds.size} of ${TOPICS.length}`;
  const filter = el('section', `filter${opts.topicsOpen ? ' open' : ''}`);
  filter.setAttribute('aria-label', 'Filters');

  const controlsRow = el('div', 'controls-row');
  const fHead = el('div', 'filter-head');
  const fTitle = el('h2', undefined, 'Followed Topics');
  fTitle.id = 'filter-h';
  const fHeadRight = el('div', 'filter-head-right');
  fHeadRight.id = 'filter-head-right';
  if (opts.followedIds.size < TOPICS.length) {
    fHeadRight.appendChild(createShowAllButton('filter-reset', 'follow-all-head'));
  }
  const fCount = el('p', 'num', countText);
  fCount.id = 'filter-count';
  fHeadRight.appendChild(fCount);
  fHead.appendChild(fTitle);
  fHead.appendChild(fHeadRight);
  controlsRow.appendChild(fHead);

  const fToggle = el('button', 'filter-toggle');
  fToggle.type = 'button';
  fToggle.dataset.filterToggle = '';
  fToggle.dataset.focusKey = 'filter-toggle';
  fToggle.setAttribute('aria-expanded', String(opts.topicsOpen));
  fToggle.setAttribute('aria-controls', 'chips');
  const fSummary = el('strong', 'num', `${countText} Topics`);
  fSummary.id = 'filter-toggle-summary';
  const fDot = el('span', undefined, '\u00b7');
  fDot.setAttribute('aria-hidden', 'true');
  const fAction = el('span', undefined, opts.topicsOpen ? 'Done' : 'Edit');
  fAction.id = 'filter-toggle-action';
  fToggle.appendChild(fSummary);
  fToggle.appendChild(fDot);
  fToggle.appendChild(fAction);
  fToggle.appendChild(createIcon('down', 16));

  const thresholdEl = renderThresholdControl(opts.threshold);
  const wideControls =
    typeof matchMedia === 'function' ? matchMedia('(min-width: 600px)').matches : opts.desktop;
  if (wideControls) {
    controlsRow.appendChild(thresholdEl);
  }
  filter.appendChild(controlsRow);
  filter.appendChild(fToggle);

  const fCollapse = el('div', 'filter-collapse');
  const fInner = el('div', 'chips-wrap');
  fInner.id = 'chips-wrap';
  const chips = el('div', 'chips');
  chips.id = 'chips';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-labelledby', 'filter-h');
  chips.appendChild(renderChips(opts.followedIds));
  fInner.appendChild(chips);
  if (opts.followedIds.size < TOPICS.length) {
    fInner.appendChild(createShowAllButton('filter-reset-mobile', 'follow-all'));
  }
  fCollapse.appendChild(fInner);
  filter.appendChild(fCollapse);
  if (!wideControls) {
    filter.appendChild(thresholdEl);
  }
  home.appendChild(filter);

  const bands = el('div');
  bands.id = 'bands';
  bands.appendChild(
    renderHomeBands(model, {
      followedIds: opts.followedIds,
      savedIds: opts.savedIds,
      threshold: opts.threshold,
      ydayOpen: opts.ydayOpen,
      desktop: opts.desktop,
      now: opts.now,
    }),
  );
  home.appendChild(bands);
  return home;
}

export function renderTopicBands(
  topic: TopicDef,
  model: TopicModel,
  opts: {
    savedIds: ReadonlySet<string>;
    threshold: Threshold;
    digestOpenState: ReadonlyMap<string, boolean>;
    now: Date;
  },
): DocumentFragment {
  const frag = document.createDocumentFragment();
  let openedFirstDigest = false;
  for (const run of model.runs) {
    const runEntry: TodayRunEntry = {
      key: run.key,
      iso: run.iso,
      ms: run.ms,
      hhmm: run.hhmm,
      sky: run.sky,
      dayLabel: run.dayLabel,
      isToday: run.isToday,
      isWaiting: false,
      waitingState: null,
      seen: false,
      items: run.items,
      hiddenByThreshold: run.hiddenByThreshold,
    };
    const digest = run.digest;
    const digestKey = `${topic.id}:${run.iso}`;
    let digestOpen = false;
    if (digest) {
      if (opts.digestOpenState.has(digestKey)) {
        digestOpen = Boolean(opts.digestOpenState.get(digestKey));
      } else if (!openedFirstDigest) {
        digestOpen = true;
      }
      if (!openedFirstDigest) openedFirstDigest = true;
    }

    const emptyNote =
      digest !== null
        ? 'No Items for this Topic in this Run.'
        : model.rawCount === 0
          ? `No Items for ${topic.name} in this Run or the last 30 days, so there is no Digest.`
          : 'No new Items for this Topic in this Run, so there is no Digest.';

    frag.appendChild(
      renderRunBand(runEntry, {
        now: opts.now,
        savedIds: opts.savedIds,
        threshold: opts.threshold,
        feed: true,
        small: true,
        digest,
        digestOpen,
        digestKey,
        emptyNote,
      }),
    );
  }

  const end = el('p', 'end');
  end.appendChild(createIcon('end', 20));
  const endSpan = el('span');
  endSpan.appendChild(
    el(
      'strong',
      undefined,
      `That\u2019s every Item scoring ${opts.threshold} or more for ${topic.name} in the last 30 days.`,
    ),
  );
  endSpan.appendChild(
    document.createTextNode(
      opts.threshold < 7
        ? ` Items below 7 are kept for 7 days. Nothing below ${opts.threshold}.`
        : ` Nothing older, nothing below ${opts.threshold}.`,
    ),
  );
  end.appendChild(endSpan);
  frag.appendChild(end);
  return frag;
}

export function renderTopicView(
  topic: TopicDef,
  model: TopicModel,
  opts: {
    followedIds: ReadonlySet<TopicId>;
    savedIds: ReadonlySet<string>;
    threshold: Threshold;
    digestOpenState: ReadonlyMap<string, boolean>;
    now: Date;
    offline: boolean;
  },
): HTMLElement {
  const wrap = el('div', 'sub-view');
  const subTop = el('div', 'sub-top');
  const back = el('a', 'back');
  back.href = '#/';
  back.dataset.focusKey = 'back-today';
  back.appendChild(createIcon('back', 16));
  back.appendChild(document.createTextNode('Today'));
  subTop.appendChild(back);
  wrap.appendChild(subTop);

  const head = el('div', 'page-head');
  const h1 = el('h1', undefined, topic.name);
  h1.tabIndex = -1;
  h1.dataset.focusKey = 'view-h1';
  head.appendChild(h1);

  const countP = el('p', 'topic-count num', topicCountText(model.visibleCount, opts.threshold));
  countP.id = 'topic-count';
  head.appendChild(countP);

  if (topic.id === 'research') {
    head.appendChild(
      el('p', 'topic-note', 'Preprints from arXiv. These papers have not been peer reviewed.'),
    );
  }

  const topicControls = el('div', 'topic-controls');
  topicControls.appendChild(renderThresholdControl(opts.threshold, 'topic-threshold'));
  const isFollowed = opts.followedIds.has(topic.id);
  const followBtn = el('button', 'follow');
  followBtn.type = 'button';
  followBtn.dataset.follow = topic.id;
  followBtn.dataset.focusKey = `follow:${topic.id}`;
  followBtn.dataset.following = String(isFollowed);
  const followLabel = el('span', 'follow-label', isFollowed ? 'Following' : 'Follow');
  // Reserve the longer label's width so toggling Follow/Following never shifts size.
  const followSizer = el('span', 'follow-sizer', 'Following');
  followSizer.setAttribute('aria-hidden', 'true');
  followBtn.appendChild(followLabel);
  followBtn.appendChild(followSizer);
  topicControls.appendChild(followBtn);
  head.appendChild(topicControls);

  if (opts.offline) {
    const off = el('p', 'status-note');
    off.setAttribute('role', 'status');
    off.appendChild(el('strong', undefined, 'Offline. '));
    off.appendChild(document.createTextNode('Showing the last loaded Feed from this device.'));
    head.appendChild(off);
  }
  wrap.appendChild(head);

  const bands = el('div');
  bands.id = 'topic-bands';
  bands.appendChild(
    renderTopicBands(topic, model, {
      savedIds: opts.savedIds,
      threshold: opts.threshold,
      digestOpenState: opts.digestOpenState,
      now: opts.now,
    }),
  );
  wrap.appendChild(bands);
  return wrap;
}

export function renderSavedView(
  savedItems: readonly ItemData[],
  savedIds: ReadonlySet<string>,
  now: Date,
): HTMLElement {
  const wrap = el('div', 'sub-view');
  const head = el('div', 'page-head');
  const h1 = el('h1', undefined, 'Saved');
  h1.tabIndex = -1;
  h1.dataset.focusKey = 'view-h1';
  head.appendChild(h1);

  if (!savedItems.length) {
    wrap.appendChild(head);
    const empty = el('div', 'empty');
    empty.appendChild(el('h2', undefined, 'Nothing Saved yet'));
    empty.appendChild(
      el(
        'p',
        undefined,
        'Tap the bookmark on any Item to keep it here. Saved Items stay on this device only; there is no account.',
      ),
    );
    const backBtn = el('a', 'btn', 'Back to today');
    backBtn.href = '#/';
    backBtn.dataset.focusKey = 'back-today';
    empty.appendChild(backBtn);
    wrap.appendChild(empty);
    return wrap;
  }

  head.appendChild(
    el('p', undefined, `${plural(savedItems.length, 'Saved Item')}, kept on this device only`),
  );
  wrap.appendChild(head);

  const ul = el('ul', 'list');
  for (const item of savedItems) {
    ul.appendChild(renderItem(item, { savedIds, context: true, now }));
  }
  wrap.appendChild(ul);

  const end = el('p', 'end');
  end.appendChild(createIcon('end', 20));
  const endSpan = el('span');
  endSpan.appendChild(el('strong', undefined, 'That\u2019s everything you Saved.'));
  endSpan.appendChild(document.createTextNode(' Newest Saved first.'));
  end.appendChild(endSpan);
  wrap.appendChild(end);
  return wrap;
}

export function renderLoadingView(title: string, showBack: boolean): HTMLElement {
  const wrap = el('div', showBack ? 'sub-view' : undefined);
  if (showBack) {
    const subTop = el('div', 'sub-top');
    const back = el('a', 'back');
    back.href = '#/';
    back.appendChild(createIcon('back', 16));
    back.appendChild(document.createTextNode('Today'));
    subTop.appendChild(back);
    wrap.appendChild(subTop);
  }
  const head = el('div', showBack ? 'page-head' : 'today');
  const h1 = el('h1', undefined, title);
  h1.tabIndex = -1;
  head.appendChild(h1);
  wrap.appendChild(head);

  const note = el('p', 'status-note is-loading', 'Loading the latest Run\u2026');
  note.setAttribute('role', 'status');
  wrap.appendChild(note);
  return wrap;
}

export function renderErrorView(title: string, showBack: boolean): HTMLElement {
  const wrap = el('div', showBack ? 'sub-view' : undefined);
  if (showBack) {
    const subTop = el('div', 'sub-top');
    const back = el('a', 'back');
    back.href = '#/';
    back.dataset.focusKey = 'back-today';
    back.appendChild(createIcon('back', 16));
    back.appendChild(document.createTextNode('Today'));
    subTop.appendChild(back);
    wrap.appendChild(subTop);
  }
  const head = el('div', showBack ? 'page-head' : 'today');
  const h1 = el('h1', undefined, title);
  h1.tabIndex = -1;
  h1.dataset.focusKey = 'view-h1';
  head.appendChild(h1);
  wrap.appendChild(head);

  const empty = el('div', 'empty');
  empty.setAttribute('role', 'alert');
  empty.appendChild(el('h2', undefined, 'Couldn\u2019t load this Feed'));
  empty.appendChild(
    el(
      'p',
      undefined,
      'Nothing is cached on this device yet. Check your connection and try again.',
    ),
  );
  const retry = el('button', 'btn', 'Try again');
  retry.type = 'button';
  retry.dataset.retry = '';
  retry.dataset.focusKey = 'retry';
  empty.appendChild(retry);
  wrap.appendChild(empty);
  return wrap;
}

export function renderNav(
  container: HTMLElement,
  route: Route,
  savedCount: number,
  mode: 'tabs' | 'top',
): void {
  const todayCur = route.name !== 'saved';
  const cls = mode === 'tabs' ? 'tab' : 'top-link';
  const iconSize = mode === 'tabs' ? 20 : 16;
  container.replaceChildren();

  const todayLink = el('a', cls);
  todayLink.href = '#/';
  if (todayCur) todayLink.setAttribute('aria-current', 'page');
  todayLink.appendChild(createIcon('list', iconSize));
  todayLink.appendChild(document.createTextNode('Today'));
  container.appendChild(todayLink);

  const savedLink = el('a', cls);
  savedLink.href = '#/saved';
  if (!todayCur) savedLink.setAttribute('aria-current', 'page');
  savedLink.appendChild(createIcon('mark', iconSize));
  const label = el('span');
  label.appendChild(document.createTextNode('Saved'));
  if (savedCount > 0) {
    label.appendChild(document.createTextNode(' '));
    label.appendChild(el('span', 'count', String(savedCount)));
  }
  savedLink.appendChild(label);
  container.appendChild(savedLink);
}
