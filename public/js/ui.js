import * as api from './api.js';
import {
  createState, loadCache, saveCache, syncFromServer, queueWrite,
  applyTheme, fetchMonth, STORAGE_WARNING,
} from './state.js';
import {
  escapeHtml, dateLabel, durationLabel, timeLabel,
  greeting, progressOf, levelFor, uid,
} from './util.js';
import { ART, taskArt, heroArt } from './illustrations.js';
import { icon, taskIcon } from './icons.js';
import { renderCalendar } from './calendar.js';
import { renderFocus } from './timer.js';
import { renderTrain } from './train.js';
import { animateProgress, playViewEnter, tweenNumber } from './motion.js';
import * as sound from './sound-manager.js';

const state = createState();
const el = {
  main: document.querySelector('#main'),
  sidebar: document.querySelector('#sidebar'),
  bottom: document.querySelector('#bottom-nav'),
  topbar: document.querySelector('#topbar'),
  gate: document.querySelector('#name-gate'),
  toast: document.querySelector('#toast'),
};

const NAV = [
  { path: '/home', label: 'Home', icon: 'home' },
  { path: '/timetable', label: 'Timetable', icon: 'list' },
  { path: '/calendar', label: 'Calendar', icon: 'calendar' },
  { path: '/focus', label: 'Focus', icon: 'clock' },
  { path: '/train', label: 'Train', icon: 'brain' },
];

let searchTerm = '';
let editingTaskId = null;
let addingTask = false;
let deleteAskId = null;
let resetAsk = false;
let toastTimer = null;
let lastRenderedPath = null;
let flashTickId = null;
let flashTrainId = null;

function currentRoute() {
  const raw = location.hash.replace(/^#/, '') || '/home';
  const [path, query = ''] = raw.split('?');
  return { path, params: new URLSearchParams(query) };
}

function toast(message, kind = '') {
  clearTimeout(toastTimer);
  el.toast.textContent = message;
  el.toast.className = `toast show ${kind}`;
  toastTimer = setTimeout(() => { el.toast.className = 'toast'; }, 4200);
}

function announceBadges(badges = []) {
  badges.forEach((badge, index) => {
    setTimeout(() => toast(`${badge.label}. ${badge.note}`, 'badge'), index * 1100);
  });
}

function friendly(error) {
  if (error.code === 'offline' || error.code === 'network' || error.code === 'timeout') {
    toast('Server is away. Today still works from this browser.');
  } else {
    toast(error.message || 'That did not work. Try again.');
  }
}

function retryable(error) {
  return !error.status || error.status === 429 || error.status >= 500;
}

function queuedKey(type, payload) {
  if (type === 'settings') return 'settings';
  if (type === 'tick' || type === 'untick') return `tick:${payload.date}:${payload.taskId}`;
  if (type === 'train') return `train:${payload.date}:${payload.kind}`;
  return null;
}

function dropQueued(type, payload) {
  const key = queuedKey(type, payload);
  if (key) state.queue = state.queue.filter((op) => queuedKey(op.type, op.payload) !== key);
}

async function refreshToday() {
  if (!state.online || !api.isOnline()) return;
  try {
    const [day, stats] = await Promise.all([
      api.get(`/days/${state.today}`),
      api.get(`/stats?date=${state.today}`),
    ]);
    state.day = day;
    state.stats = stats;
    saveCache(state);
  } catch (error) {
    // The visible page stays usable. The next sync will pick this up.
  }
}

async function doWrite({ type, payload, call, optimistic, refresh = false }) {
  optimistic?.();
  saveCache(state);
  render();

  if (state.online && api.isOnline()) {
    try {
      const result = await call();
      dropQueued(type, payload);
      announceBadges(result?.badges);
      if (refresh) await refreshToday();
    } catch (error) {
      if (retryable(error)) {
        queueWrite(state, type, payload);
        toast('Saved here. It will sync when the server is back.');
      } else {
        toast(error.message || 'That did not work.');
      }
    }
  } else {
    queueWrite(state, type, payload);
    toast('Saved here. It will sync when the server is back.');
  }

  saveCache(state);
  render();
}

function renderNav() {
  const { path } = currentRoute();
  const activeIndex = NAV.findIndex((item) => path === item.path);
  const links = NAV.map((item) => `
    <a class="nav-icon ${path === item.path ? 'active' : ''}" href="#${item.path}"
      aria-label="${item.label}" title="${item.label}" ${path === item.path ? 'aria-current="page"' : ''}>
      ${icon(item.icon, 20)}
    </a>`).join('');
  const avatar = `<a class="nav-avatar" href="#/settings" aria-label="Settings" title="Settings">${icon('settings', 20)}</a>`;

  [el.sidebar, el.bottom].forEach((container) => {
    if (!container.querySelector('.nav-links')) {
      container.insertAdjacentHTML('afterbegin', '<span class="nav-indicator" aria-hidden="true"></span><span class="nav-links"></span>');
    }
    container.querySelector('.nav-links').innerHTML = links + avatar;
    const indicator = container.querySelector('.nav-indicator');
    indicator.hidden = activeIndex < 0;
    if (activeIndex >= 0) indicator.style.setProperty('--active-index', String(activeIndex));
  });
}

function searchResults() {
  const term = searchTerm.trim().toLowerCase();
  if (!term) return '';
  const tasks = state.tasks.filter((task) => task.title.toLowerCase().includes(term)).slice(0, 5)
    .map((task) => ({ kind: 'task', id: task.id, label: task.title, sub: `${timeLabel(task.startTime)} · task` }));
  const notes = state.notes.filter((note) => note.text.toLowerCase().includes(term)).slice(0, 4)
    .map((note) => ({ kind: 'note', id: note.id, label: note.text.slice(0, 70), sub: 'note' }));
  const goals = state.goals.filter((goal) => goal.text.toLowerCase().includes(term)).slice(0, 3)
    .map((goal) => ({ kind: 'goal', id: goal.id, label: goal.text.slice(0, 70), sub: 'goal' }));
  const found = [...tasks, ...notes, ...goals];
  if (!found.length) return '<p class="search-empty">Nothing here. Try another word.</p>';
  return found.map((item) => `
    <button type="button" data-search-kind="${item.kind}" data-search-id="${item.id}">
      ${escapeHtml(item.label)}<small>${escapeHtml(item.sub)}</small>
    </button>`).join('');
}

function renderTopbar() {
  const { path } = currentRoute();
  el.topbar.className = `topbar${path === '/home' ? '' : ' topbar--plain'}`;
  el.topbar.innerHTML = `
    <div class="search-wrap">
      <label class="search-pill">
        ${icon('search', 20)}
        <span class="visually-hidden">Search tasks and notes</span>
        <input id="global-search" type="search" autocomplete="off" placeholder="Search tasks and notes" value="${escapeHtml(searchTerm)}">
      </label>
      <div class="search-results" id="search-results" hidden>${searchResults()}</div>
    </div>
    <div class="menu-wrap">
      <button class="menu-button sound-toggle" type="button" data-action="sound-toggle" aria-label="${sound.isEnabled() ? 'Mute sound' : 'Unmute sound'}" title="${sound.isEnabled() ? 'Mute sound' : 'Unmute sound'}">${icon(sound.isEnabled() ? 'volume-2' : 'volume-x', 20)}</button>
      <button class="menu-button" type="button" data-action="menu-toggle" aria-label="Open menu" aria-expanded="false">${icon('menu', 24)}</button>
      <div class="menu-popover" id="menu-popover" hidden>
        ${NAV.map((item) => `<a href="#${item.path}">${item.label}</a>`).join('')}
        <a href="#/stats">Stats</a>
        <a href="#/notes">Notes & goals</a>
        <a href="#/settings">Settings</a>
        <button type="button" data-action="resync">Try sync now</button>
      </div>
    </div>`;

  const input = el.topbar.querySelector('#global-search');
  const results = el.topbar.querySelector('#search-results');
  input.addEventListener('input', () => {
    searchTerm = input.value;
    results.innerHTML = searchResults();
    results.hidden = !searchTerm.trim();
  });
  input.addEventListener('blur', () => setTimeout(() => { results.hidden = true; }, 140));

  const menuButton = el.topbar.querySelector('[data-action="menu-toggle"]');
  const popover = el.topbar.querySelector('#menu-popover');
  menuButton.addEventListener('click', () => {
    popover.hidden = !popover.hidden;
    menuButton.setAttribute('aria-expanded', String(!popover.hidden));
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.menu-wrap') && !popover.hidden) {
      popover.hidden = true;
      menuButton.setAttribute('aria-expanded', 'false');
    }
  }, { once: true });
}

function letters(word) {
  return [...word].map((char) => `<span class="glyph">${char === ' ' ? '&nbsp;' : char}</span>`).join('');
}

function toMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function nextTask() {
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  const sorted = [...state.tasks].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return sorted.find((task) => toMinutes(task.startTime) > now) || sorted[0] || null;
}

function isDone(id) {
  return state.day.tasks.some((row) => String(row.task_id) === String(id));
}

function updateClock() {
  const clock = document.querySelector('#hero-clock');
  if (!clock) return;
  const now = new Date();
  clock.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
}

function renderHome() {
  const upcoming = nextTask();
  const progress = state.day.progress || progressOf(state.day.completed, state.day.total);
  const circumference = 2 * Math.PI * 46;
  const offset = circumference * (1 - Math.min(100, progress) / 100);

  el.main.innerHTML = `
    <div class="bento home-grid">
      <section class="panel panel--teal hero panel--notch-tr" aria-label="Today">
        <div class="hero-meta"><span>${dateLabel(state.today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span><span id="hero-clock">--:--:--</span></div>
        <div class="hero-copy">
          <h1 class="display"><span class="hero-line">${letters('SHOW')}</span><span class="hero-line">${letters('EVERY DAY')}</span></h1>
          <p class="hero-sub">${greeting(state.settings.name || 'there')}</p>
          <p class="hero-sub">Seventeen blocks. One day at a time.</p>
        </div>
        <div class="hero-art-wrap">${heroArt()}</div>
        <div class="hero-bottom">
          <div class="progress-block">
            <svg class="progress-ring" viewBox="0 0 108 108" aria-hidden="true">
              <circle class="track" cx="54" cy="54" r="46"></circle>
              <circle class="fill" cx="54" cy="54" r="46" data-progress-property="strokeDashoffset" data-progress-start="${circumference}" data-progress-value="${offset}" data-progress-unit="" style="stroke-dasharray:${circumference};stroke-dashoffset:${circumference}"></circle>
            </svg>
            <div class="ring-label">${progress}%</div>
          </div>
          <div class="today-label"><span class="eyebrow">Today</span><strong>${state.day.completed} of ${state.day.total} blocks</strong></div>
        </div>
      </section>

      <section class="panel up-next panel--notch-bl" aria-label="Up next">
        <p class="eyebrow">Up next</p>
        <div class="up-next-icon">${upcoming ? taskIcon(upcoming.art) : taskIcon('sleep')}</div>
        <h2>${escapeHtml(upcoming?.title || 'Nothing left')}</h2>
        <p>${upcoming ? `${timeLabel(upcoming.startTime)} · ${durationLabel(upcoming.durationMin)}` : 'The day is yours.'}</p>
        <button class="pill pill--dark" type="button" data-action="start-next" data-task-id="${upcoming?.id || ''}">${icon('arrow-right', 20)} Start</button>
      </section>

      <section class="panel panel--dark today-card" aria-label="Today's plan">
        <div>
          <p class="eyebrow">Today's plan</p>
          <div class="today-count">${state.day.completed}<span>/${state.day.total}</span> done</div>
          <p class="today-next">Next: ${escapeHtml(upcoming?.title || 'nothing')}, ${upcoming ? timeLabel(upcoming.startTime) : '—'}</p>
        </div>
        <button class="pill pill--accent" type="button" data-action="open-plan">${icon('arrow-right', 20)} Open plan</button>
      </section>
    </div>`;

  updateClock();
}

function taskForm(task, mode) {
  const value = (key) => escapeHtml(task?.[key] ?? '');
  const artOptions = Object.keys(ART).map((key) => `<option value="${key}" ${task?.art === key ? 'selected' : ''}>${key.replaceAll('-', ' ')}</option>`).join('');
  return `
    <form class="inline-form" id="${mode}-form">
      <div class="field"><label for="${mode}-title">Title</label><input id="${mode}-title" name="title" required maxlength="120" value="${value('title')}"></div>
      <div class="row">
        <div class="field"><label for="${mode}-time">Start</label><input id="${mode}-time" name="startTime" type="time" required value="${value('startTime')}"></div>
        <div class="field"><label for="${mode}-duration">Minutes</label><input id="${mode}-duration" name="durationMin" type="number" min="1" max="600" required value="${value('durationMin') || 30}"></div>
      </div>
      <div class="row">
        <div class="field"><label for="${mode}-category">Category</label><input id="${mode}-category" name="category" required maxlength="60" value="${value('category') || 'Study'}"></div>
        <div class="field"><label for="${mode}-art">Art</label><select id="${mode}-art" name="art">${artOptions}</select></div>
      </div>
      <div class="field"><label for="${mode}-description">Description</label><textarea id="${mode}-description" name="description" rows="2" maxlength="600">${value('description')}</textarea></div>
      <div class="field"><label for="${mode}-details">Tips, one per line</label><textarea id="${mode}-details" name="details" rows="2">${escapeHtml((task?.details || []).join('\n'))}</textarea></div>
      <div class="control-row"><button class="pill pill--accent" type="submit">${mode === 'edit' ? 'Save changes' : 'Add block'}</button><button class="pill" type="button" data-action="cancel-form">Cancel</button></div>
    </form>`;
}

function renderTimetable(params) {
  const flashedTaskId = flashTickId;
  flashTickId = null;
  if (params.has('task')) state.selectedTaskId = params.get('task');
  const tasks = [...state.tasks].sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (!tasks.some((task) => String(task.id) === String(state.selectedTaskId))) {
    state.selectedTaskId = tasks[0]?.id ?? null;
  }
  const selected = tasks.find((task) => String(task.id) === String(state.selectedTaskId));
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  const current = tasks.find((task) => toMinutes(task.startTime) <= now && toMinutes(task.startTime) + task.durationMin > now);

  el.main.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">Timetable</p>
      <h1>Seventeen blocks, 06:00 to 22:00.</h1>
      <p>Tick what you did. Delete what you did not need. Past days keep their own totals.</p>
    </div>
    <div class="page-grid">
      <section class="panel" aria-label="Daily timeline">
        <div class="panel-head">
          <div>
            <p class="eyebrow">Schedule</p>
            <h2 class="section-title">All blocks</h2>
          </div>
          <div class="head-actions">
            <button class="pill pill--accent" type="button" data-action="task-add">${icon('plus', 20)} Add block</button>
            <button class="pill" type="button" data-action="task-reset">${icon('rotate-ccw', 20)} ${resetAsk ? 'Yes, reset' : 'Reset default'}</button>
            ${resetAsk ? '<button class="pill pill--small" type="button" data-action="reset-cancel">Cancel</button>' : ''}
          </div>
        </div>
        <div class="timeline">
          ${tasks.map((task) => `
            <div class="timeline-row ${String(task.id) === String(state.selectedTaskId) ? 'selected' : ''} ${String(current?.id) === String(task.id) ? 'now' : ''}"
              role="button" tabindex="0" data-action="task-select" data-task-id="${task.id}">
              <button class="tick ${String(task.id) === String(flashedTaskId) ? 'just-toggled' : ''}" type="button" data-action="tick" data-task-id="${task.id}" aria-pressed="${isDone(task.id)}" aria-label="Mark ${escapeHtml(task.title)} as done">
                ${icon('check', 20)}
              </button>
              <span class="list-icon">${taskIcon(task.art)}</span>
              <span class="timeline-title">${escapeHtml(task.title)}</span>
              <span>${String(current?.id) === String(task.id) ? '<span class="now-tag">Now</span>' : `<span class="timeline-time">${timeLabel(task.startTime)}</span>`}</span>
            </div>`).join('') || '<p class="muted">No blocks yet. Add one.</p>'}
        </div>
        ${addingTask ? taskForm(null, 'add') : ''}
      </section>

      <aside class="panel detail" aria-label="Selected activity">
        ${selected ? `
          <div class="detail-art">${taskArt(selected.art)}</div>
          <p class="detail-meta">${timeLabel(selected.startTime)} · ${durationLabel(selected.durationMin)} · ${escapeHtml(selected.category)}</p>
          <h2>${escapeHtml(selected.title)}</h2>
          <p class="muted">${escapeHtml(selected.description)}</p>
          <ol class="tips">${(selected.details || []).map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}</ol>
          <div class="detail-actions">
            <div class="control-row">
              <button class="pill ${isDone(selected.id) ? '' : 'pill--accent'} ${String(selected.id) === String(flashedTaskId) ? 'just-toggled' : ''}" type="button" data-action="tick" data-task-id="${selected.id}">${icon('check', 20)} ${isDone(selected.id) ? 'Undo tick' : 'Tick it off'}</button>
              <button class="pill" type="button" data-action="task-edit">${icon('pencil', 20)} Edit</button>
              <button class="pill" type="button" data-action="task-delete">${icon('trash-2', 20)} Delete</button>
            </div>
          </div>
          ${editingTaskId === selected.id ? taskForm(selected, 'edit') : ''}
          ${deleteAskId === selected.id ? `
            <div class="danger-zone">
              <p>Delete <strong>${escapeHtml(selected.title)}</strong>? Past days keep their totals.</p>
              <div class="control-row"><button class="pill pill--dark" type="button" data-action="task-delete-confirm" data-task-id="${selected.id}">Delete</button><button class="pill" type="button" data-action="task-delete-cancel">Keep it</button></div>
            </div>` : ''}
        ` : '<p class="muted">Nothing selected.</p>'}
      </aside>
    </div>`;
}

function animateNumbers(root) {
  root.querySelectorAll('[data-count]').forEach((node) => tweenNumber(node, node.dataset.count));
}

function renderStats() {
  const stats = state.stats || {};
  const weekly = stats.weekly || [];
  const maxCompletion = Math.max(1, ...weekly.map((day) => day.progress));
  const maxHours = Math.max(0.1, ...weekly.map((day) => day.studyHours));
  const metrics = [
    ['Tasks today', stats.tasksToday ?? 0],
    ['Total study hours', stats.totalStudyHours ?? 0],
    ['Weekly study hours', stats.weeklyStudyHours ?? 0],
    ['Streak', stats.streak ?? 0],
    ['Monthly productivity', `${stats.monthlyProductivity ?? 0}%`],
    ['Learning sessions', stats.learningSessions ?? 0],
  ];

  el.main.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">Stats</p>
      <h1>The numbers, plain.</h1>
      <p>Study time counts Study, Coding, Language, Memory and Project blocks.</p>
    </div>
    <section class="panel">
      <table class="metric-table">
        <thead><tr><th>Number</th><th>Today / all time</th></tr></thead>
        <tbody>${metrics.map(([label, value]) => `<tr><td>${label}</td><td>${typeof value === 'number' ? `<span data-count="${value}">0</span>` : value}</td></tr>`).join('')}</tbody>
      </table>
    </section>
    <div class="page-grid page-grid--stats" style="margin-top:var(--gutter)">
      <section class="panel">
        <h2 class="section-title">Weekly completion</h2>
        <div class="chart">${weekly.map((day) => `<div class="bar ${day.date === state.today ? 'accent' : ''}" title="${dateLabel(day.date)}: ${day.progress}%"><span data-progress-value="${Math.max(4, (day.progress / maxCompletion) * 100)}" style="height:0"></span><small>${dateLabel(day.date, { weekday: 'short' })}</small></div>`).join('')}</div>
      </section>
      <section class="panel">
        <h2 class="section-title">Weekly study hours</h2>
        <div class="chart">${weekly.map((day) => `<div class="bar ${day.date === state.today ? 'accent' : ''}" title="${dateLabel(day.date)}: ${day.studyHours}h"><span data-progress-value="${Math.max(4, (day.studyHours / maxHours) * 100)}" style="height:0"></span><small>${dateLabel(day.date, { weekday: 'short' })}</small></div>`).join('')}</div>
      </section>
    </div>`;
  animateNumbers(el.main);
}

function renderNotes() {
  el.main.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">Notes & goals</p>
      <h1>Put it somewhere.</h1>
      <p class="editorial-aside">A goal is a promise you can tick. A note is just a note.</p>
    </div>
    <div class="page-grid page-grid--notes">
      <section class="panel">
        <h2 class="section-title">Today's goals</h2>
        <div>${state.goals.map((goal) => `
          <div class="goal-row ${goal.done ? 'done' : ''}">
            <button class="tick" type="button" data-action="goal-toggle" data-id="${goal.id}" aria-pressed="${goal.done}" aria-label="Toggle goal">${icon('check', 20)}</button>
            <span>${escapeHtml(goal.text)}</span>
            <button class="link-button" type="button" data-action="goal-delete" data-id="${goal.id}" aria-label="Delete goal">${icon('trash-2', 20)}</button>
          </div>`).join('') || '<p class="muted">No goals yet. Write one.</p>'}</div>
        <form class="inline-form" id="goal-form">
          <div class="field"><label class="visually-hidden" for="goal-text">New goal</label><input id="goal-text" name="text" maxlength="300" placeholder="Finish the DB worksheet" required></div>
          <button class="pill pill--accent" type="submit">Add goal</button>
        </form>
        <div class="empty-guide">
          <p class="eyebrow">A good goal</p>
          <p>Small enough to finish today. Clear enough to know when it is done.</p>
          <ul><li>Finish the database worksheet</li><li>Revise chapter four</li><li>Send the course form</li></ul>
        </div>
      </section>
      <section class="panel">
        <h2 class="section-title">Notes</h2>
        <div>${state.notes.map((note) => `
          <article class="note-entry">
            <time datetime="${escapeHtml(note.createdAt)}">${new Date(note.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</time>
            <p>${escapeHtml(note.text)}</p>
            <button class="link-button" type="button" data-action="note-delete" data-id="${note.id}">Delete</button>
          </article>`).join('') || '<p class="muted">No notes yet.</p>'}</div>
        <form class="inline-form" id="note-form">
          <div class="field"><label class="visually-hidden" for="note-text">New note</label><textarea id="note-text" name="text" rows="3" maxlength="4000" placeholder="Revise normalisation before Thursday's DB lab" required></textarea></div>
          <button class="pill pill--accent" type="submit">Save note</button>
        </form>
        <div class="empty-guide">
          <p class="eyebrow">Worth keeping</p>
          <p>A note holds the thing you would otherwise lose: a date, a decision, an idea that needs time.</p>
          <p class="editorial-aside">Write it now. Sort it later.</p>
        </div>
      </section>
    </div>`;
}

function renderSettings() {
  const s = state.settings;
  el.main.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">Settings</p>
      <h1>Make it yours.</h1>
      <p>One profile on this machine. No email, no password.</p>
    </div>
    <div class="stack">
      <section class="panel">
        <form class="settings-form" id="settings-form">
          <div class="field"><label for="setting-name">Name</label><input id="setting-name" name="name" maxlength="60" required value="${escapeHtml(s.name || '')}"></div>
          <div class="field"><label for="setting-theme">Theme</label><select id="setting-theme" name="theme"><option value="light" ${s.theme === 'light' ? 'selected' : ''}>Light</option><option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Dark</option></select></div>
          <label class="switch-row"><span>Interface sound</span><input type="checkbox" name="soundEnabled" aria-label="Interface sound" ${sound.isEnabled() ? 'checked' : ''}></label>
          <label class="switch-row"><span>Task sound</span><input type="checkbox" name="taskSound" aria-label="Task sound" ${s.taskSound ? 'checked' : ''}></label>
          <label class="switch-row"><span>Timer sound</span><input type="checkbox" name="timerSound" aria-label="Timer sound" ${s.timerSound ? 'checked' : ''}></label>
          <div class="field"><label for="setting-timezone">Time zone</label><input id="setting-timezone" name="timezone" maxlength="80" value="${escapeHtml(s.timezone)}"></div>
          <div><button class="pill pill--accent" type="submit">Save settings</button></div>
        </form>
      </section>
      <section class="panel">
        <h2 class="section-title">Backup</h2>
        <p class="muted">Export gives you the whole SQLite data set as JSON. Import replaces what is here.</p>
        <div class="control-row"><button class="pill" type="button" data-action="export">Export JSON</button><label class="pill" for="import-file">Choose backup</label><input id="import-file" class="visually-hidden" type="file" accept="application/json"></div>
        <div id="import-confirm"></div>
      </section>
      <section class="panel danger-panel">
        <p class="eyebrow">Delete everything</p>
        <h2 class="section-title">Start clean.</h2>
        <form id="delete-form" class="inline-form">
          <div class="field"><label for="delete-word">Type DELETE to confirm</label><input id="delete-word" name="word" autocomplete="off" required></div>
          <div><button class="pill pill--dark" type="submit">Delete all data</button></div>
        </form>
      </section>
    </div>`;

  el.main.querySelector('#import-file').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || !data.profile) throw new Error('wrong shape');
      el.main.querySelector('#import-confirm').innerHTML = `
        <div class="danger-zone" style="background:var(--paper);color:var(--text)">
          <p>Backup from ${escapeHtml(String(data.exportedAt || 'an unknown date').slice(0, 10))}. Restore it?</p>
          <button class="pill pill--accent" type="button" data-action="import-confirm">Restore backup</button>
          <button class="pill" type="button" data-action="import-cancel">Cancel</button>
        </div>`;
      el.main.querySelector('[data-action="import-confirm"]').addEventListener('click', async () => {
        try {
          const result = await api.post('/import', data);
          await syncFromServer(state);
          announceBadges(result.badges);
          toast('Backup restored.');
          render();
        } catch (error) { friendly(error); }
      });
      el.main.querySelector('[data-action="import-cancel"]').addEventListener('click', () => {
        el.main.querySelector('#import-confirm').innerHTML = '';
      });
    } catch {
      toast('That is not a Brain Upgrade backup.');
    }
  });
}

async function exportBackup() {
  try {
    const data = await api.get('/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brain-upgrade-${state.today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) { friendly(error); }
}

function showNameGate() {
  el.gate.hidden = false;
  el.gate.innerHTML = `
    <form class="panel gate-card" id="name-form">
      <p class="eyebrow">First run</p>
      <h2>What should I call you?</h2>
      <p>Just a name. No email, no password. It stays on this machine.</p>
      <div class="field"><label class="visually-hidden" for="gate-name">Your name</label><input id="gate-name" name="name" maxlength="60" required placeholder="Dilan" autofocus></div>
      <p class="field-error" id="gate-error" hidden></p>
      <div class="control-row"><button class="pill pill--accent" type="submit">Save name</button></div>
    </form>`;
  el.gate.querySelector('#name-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = el.gate.querySelector('#gate-name').value.trim();
    if (!name) return;
    await doWrite({
      type: 'settings',
      payload: { name },
      optimistic: () => { state.settings.name = name; },
      call: () => api.patch('/settings', { name }),
    });
    el.gate.hidden = true;
    render();
  });
}

function render() {
  const { path, params } = currentRoute();
  const routeChanged = lastRenderedPath !== path;
  lastRenderedPath = path;
  applyTheme(state);
  renderNav();
  renderTopbar();

  switch (path) {
    case '/timetable': renderTimetable(params); break;
    case '/calendar': renderCalendar(el.main, state, {
      onMonthChange: async (month) => {
        state.calendarMonth = month;
        if (state.online && api.isOnline()) {
          try { await fetchMonth(state, month); } catch (error) { friendly(error); }
        }
        render();
      },
      onSelectDate: async (date) => {
        state.calendarSelected = date;
        if (state.online && api.isOnline()) {
          try { state.selectedDay = await api.get(`/days/${date}`); } catch (error) { friendly(error); }
        } else {
          state.selectedDay = { date, tasks: [] };
        }
        render();
      },
    }); break;
    case '/focus': renderFocus(el.main, state, {
      onSettings: (data) => saveSettings(data),
      onFinished: (minutes) => saveFocus(minutes),
    }); break;
    case '/train':
      state.flashTrainId = flashTrainId;
      flashTrainId = null;
      renderTrain(el.main, state, {
        onTrain: (kind, payload, passed) => saveTrain(kind, payload, passed),
        onMessage: (message) => toast(message),
      });
      break;
    case '/stats': renderStats(); break;
    case '/notes': renderNotes(); break;
    case '/settings': renderSettings(); break;
    default: renderHome();
  }
  if (routeChanged) playViewEnter(el.main);
  animateProgress(el.main);
}

async function saveSettings(data) {
  sound.play('save');
  await doWrite({
    type: 'settings',
    payload: data,
    optimistic: () => { state.settings = { ...state.settings, ...data }; },
    call: () => api.patch('/settings', data),
  });
}

async function saveFocus(minutes) {
  const payload = { date: state.today, minutes, clientId: uid('focus') };
  state.stats = { ...(state.stats || {}), learningSessions: (state.stats?.learningSessions || 0) + 1 };
  await doWrite({
    type: 'focus',
    payload,
    optimistic: () => {
      state.focusSessions = [...(state.focusSessions || []), {
        ...payload, completedAt: new Date().toISOString(),
      }];
    },
    call: () => api.post('/focus-sessions', payload),
    refresh: true,
  });
  toast('Twenty-five minutes done. Stand up.');
}

async function saveTrain(kind, payload, passed) {
  const body = { date: state.today, kind, payload, passed };
  flashTrainId = kind;
  if (state.settings.taskSound) {
    sound.play(passed ? (['memory', 'focus'].includes(kind) ? 'complete' : 'save') : 'tick');
  }
  await doWrite({
    type: 'train',
    payload: body,
    optimistic: () => { state.train[kind] = { date: state.today, kind, payload, passed }; },
    call: () => api.put(`/train/${state.today}/${kind}`, { payload, passed }),
  });
}

async function toggleTask(id) {
  const done = !isDone(id);
  flashTickId = id;
  const completedAfter = done ? (state.day.completed || 0) + 1 : Math.max(0, (state.day.completed || 0) - 1);
  const finishedDay = done && state.day.total > 0 && progressOf(completedAfter, state.day.total) >= 100;
  if (state.settings.taskSound) sound.play(finishedDay ? 'complete' : done ? 'tick' : 'save');
  const task = state.tasks.find((item) => String(item.id) === String(id));
  await doWrite({
    type: done ? 'tick' : 'untick',
    payload: { date: state.today, taskId: id },
    optimistic: () => {
      state.day.tasks = done
        ? [...state.day.tasks.filter((row) => String(row.task_id) !== String(id)), {
          task_id: id, task_title: task?.title || 'Block', duration_min: task?.durationMin || 0, category: task?.category || '',
        }]
        : state.day.tasks.filter((row) => String(row.task_id) !== String(id));
      state.day.completed = state.day.tasks.length;
      state.day.progress = progressOf(state.day.completed, state.day.total);
      state.day.level = levelFor(state.day.progress);
    },
    call: () => (done ? api.put(`/days/${state.today}/completions/${id}`) : api.del(`/days/${state.today}/completions/${id}`)),
    refresh: true,
  });
}

function readTaskForm(form) {
  const data = new FormData(form);
  return {
    title: String(data.get('title') || '').trim(),
    startTime: String(data.get('startTime') || ''),
    durationMin: Number(data.get('durationMin')),
    category: String(data.get('category') || 'Study').trim(),
    art: String(data.get('art') || 'personal-rest'),
    description: String(data.get('description') || '').trim(),
    details: String(data.get('details') || '').split('\n').map((line) => line.trim()).filter(Boolean),
  };
}

async function handleSubmit(event) {
  const form = event.target;
  if (!form.id || form.id === 'timer-settings') return;
  if (!['name-form', 'edit-form', 'add-form', 'goal-form', 'note-form', 'settings-form', 'delete-form'].includes(form.id)) return;
  event.preventDefault();

  if (form.id === 'edit-form') {
    const id = editingTaskId;
    const body = readTaskForm(form);
    await doWrite({
      type: 'taskUpdate', payload: { id, ...body },
      optimistic: () => { state.tasks = state.tasks.map((task) => String(task.id) === String(id) ? { ...task, ...body } : task); },
      call: () => api.patch(`/tasks/${id}`, body),
    });
    editingTaskId = null;
    render();
    return;
  }

  if (form.id === 'add-form') {
    const body = readTaskForm(form);
    const tempId = uid('task');
    const payload = { ...body, clientId: tempId, tempId, date: state.today };
    await doWrite({
      type: 'taskCreate', payload,
      optimistic: () => { state.tasks.push({ id: tempId, clientId: tempId, ...body, position: state.tasks.length + 1, archived: false }); },
      call: () => api.post('/tasks', payload),
      refresh: true,
    });
    addingTask = false;
    render();
    return;
  }

  if (form.id === 'goal-form') {
    const text = form.querySelector('#goal-text').value.trim();
    if (!text) return;
    const clientId = uid('goal');
    const payload = { date: state.today, text, clientId };
    await doWrite({
      type: 'goalCreate', payload,
      optimistic: () => { state.goals.push({ id: clientId, clientId, date: state.today, text, done: false }); },
      call: () => api.post('/goals', payload),
    });
    return;
  }

  if (form.id === 'note-form') {
    const text = form.querySelector('#note-text').value.trim();
    if (!text) return;
    sound.play('save');
    const clientId = uid('note');
    const payload = { text, clientId };
    await doWrite({
      type: 'noteCreate', payload,
      optimistic: () => { state.notes.unshift({ id: clientId, clientId, text, createdAt: new Date().toISOString() }); },
      call: () => api.post('/notes', payload),
    });
    return;
  }

  if (form.id === 'settings-form') {
    const data = {
      name: form.querySelector('#setting-name').value.trim() || null,
      theme: form.querySelector('#setting-theme').value,
      taskSound: form.querySelector('[name="taskSound"]').checked,
      timerSound: form.querySelector('[name="timerSound"]').checked,
      timezone: form.querySelector('#setting-timezone').value.trim() || 'local',
    };
    sound.setEnabled(form.querySelector('[name="soundEnabled"]').checked, { silent: true });
    await saveSettings(data);
    toast('Settings saved.');
    return;
  }

  if (form.id === 'delete-form') {
    const word = form.querySelector('#delete-word').value.trim();
    if (word !== 'DELETE') { toast('Type DELETE exactly.'); return; }
    try {
      if (state.online && api.isOnline()) await api.del('/account');
      try { localStorage.removeItem('brain-upgrade:v1'); } catch { /* storage blocked */ }
      Object.assign(state, createState());
      state.settings.name = null;
      await syncFromServer(state).catch(() => {});
      showNameGate();
      render();
      toast('Everything is cleared.');
    } catch (error) { friendly(error); }
  }
}

async function handleClick(event) {
  const result = event.target.closest('[data-search-kind]');
  if (result) {
    const target = result.dataset.searchKind === 'task' ? '#/timetable' : '#/notes';
    location.hash = target;
    if (result.dataset.searchKind === 'task') state.selectedTaskId = result.dataset.searchId;
    return;
  }

  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;
  const id = trigger.dataset.taskId || trigger.dataset.id;

  switch (action) {
    case 'sound-toggle': {
      sound.toggle();
      renderTopbar();
      el.topbar.querySelector('[data-action="sound-toggle"]')?.focus();
      const soundInput = el.main.querySelector('[name="soundEnabled"]');
      if (soundInput) soundInput.checked = sound.isEnabled();
      break;
    }
    case 'open-plan': location.hash = '#/timetable'; break;
    case 'start-next':
      if (id) state.selectedTaskId = id;
      location.hash = '#/timetable';
      break;
    case 'tick': toggleTask(id); break;
    case 'task-select':
      state.selectedTaskId = id;
      editingTaskId = null;
      deleteAskId = null;
      render();
      break;
    case 'task-edit': editingTaskId = id; deleteAskId = null; render(); break;
    case 'task-delete': deleteAskId = id; render(); break;
    case 'task-delete-cancel': deleteAskId = null; render(); break;
    case 'task-delete-confirm': {
      const payload = { id };
      await doWrite({
        type: 'taskDelete', payload,
        optimistic: () => { state.tasks = state.tasks.filter((task) => String(task.id) !== String(id)); },
        call: () => api.del(`/tasks/${id}`),
      });
      deleteAskId = null;
      state.selectedTaskId = state.tasks[0]?.id || null;
      render();
      break;
    }
    case 'task-add': addingTask = true; editingTaskId = null; render(); break;
    case 'cancel-form': addingTask = false; editingTaskId = null; render(); break;
    case 'task-reset': {
      if (!resetAsk) { resetAsk = true; render(); break; }
      const payload = { date: state.today };
      await doWrite({
        type: 'taskReset', payload,
        optimistic: () => { state.tasks = []; },
        call: () => api.post('/tasks/reset-default', payload),
        refresh: true,
      });
      resetAsk = false;
      if (state.online && api.isOnline()) {
        try { state.tasks = await api.get('/tasks'); } catch { /* keep queued copy */ }
      }
      render();
      break;
    }
    case 'reset-cancel': resetAsk = false; render(); break;
    case 'goal-toggle': {
      const goal = state.goals.find((item) => String(item.id) === String(id));
      if (!goal) break;
      const done = !goal.done;
      await doWrite({
        type: 'goalUpdate', payload: { id, done },
        optimistic: () => { goal.done = done; },
        call: () => api.patch(`/goals/${id}`, { done }),
      });
      break;
    }
    case 'goal-delete': {
      await doWrite({
        type: 'goalDelete', payload: { id },
        optimistic: () => { state.goals = state.goals.filter((goal) => String(goal.id) !== String(id)); },
        call: () => api.del(`/goals/${id}`),
      });
      break;
    }
    case 'note-delete': {
      await doWrite({
        type: 'noteDelete', payload: { id },
        optimistic: () => { state.notes = state.notes.filter((note) => String(note.id) !== String(id)); },
        call: () => api.del(`/notes/${id}`),
      });
      break;
    }
    case 'resync': {
      try {
        const badges = await syncFromServer(state);
        announceBadges(badges);
        toast('Back in sync.');
        render();
      } catch (error) { friendly(error); }
      break;
    }
    case 'export': exportBackup(); break;
    default: break;
  }
}

async function boot() {
  loadCache(state);
  applyTheme(state);

  if (state.online) {
    try {
      await syncFromServer(state);
    } catch (error) {
      friendly(error);
    }
  } else {
    toast('Server is away. Today still works from this browser.');
  }

  if (state.storageError) toast(STORAGE_WARNING);
  if (!state.settings.name) showNameGate();

  render();
  renderNav();

  setInterval(updateClock, 1000);
  window.addEventListener('hashchange', () => {
    editingTaskId = null;
    addingTask = false;
    deleteAskId = null;
    render();
  });
  el.main.addEventListener('click', handleClick);
  el.topbar.addEventListener('click', handleClick);
  document.addEventListener('submit', handleSubmit);
  el.main.addEventListener('keydown', (event) => {
    const row = event.target.closest('[data-action="task-select"]');
    if (row && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      state.selectedTaskId = row.dataset.taskId;
      render();
    }
  });

  window.addEventListener('online', async () => {
    state.online = true;
    try {
      const badges = await syncFromServer(state);
      announceBadges(badges);
      toast('Back in sync.');
    } catch (error) { friendly(error); }
    render();
  });
  window.addEventListener('offline', () => {
    state.online = false;
    toast('Server is away. Today still works from this browser.');
  });
}

boot();
