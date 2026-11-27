import { icon } from './icons.js';

let ticker = null;
let rootEl = null;
let currentState = null;
let actionsRef = null;
let lengthsOpen = false;

const PHASES = [
  { key: 'focus', label: 'Focus' },
  { key: 'short', label: 'Short break' },
  { key: 'long', label: 'Long break' },
];
const phaseName = (phase) => PHASES.find((item) => item.key === phase)?.label || 'Focus';

function minutesFor(state, phase = state.timer.phase) {
  const settings = state.settings;
  if (phase === 'short') return settings.shortMin;
  if (phase === 'long') return settings.longMin;
  return settings.focusMin;
}

function draw() {
  if (!rootEl || !currentState) return;
  const timer = currentState.timer;
  const total = minutesFor(currentState) * 60;
  const left = Math.max(0, Math.ceil(timer.remaining));
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  const digits = rootEl.querySelector('.timer-digits');
  const phase = rootEl.querySelector('.timer-phase');
  const fill = rootEl.querySelector('.timer-ring .fill');
  const startButton = rootEl.querySelector('[data-action="timer-start"]');
  if (digits) digits.textContent = `${mm}:${ss}`;
  if (phase) phase.textContent = phaseName(timer.phase).toUpperCase();
  if (fill) {
    const circumference = 2 * Math.PI * 158;
    const ratio = total ? Math.min(1, Math.max(0, timer.remaining / total)) : 0;
    fill.style.strokeDasharray = String(circumference);
    fill.style.strokeDashoffset = String(circumference * (1 - ratio));
  }
  if (startButton) {
    startButton.innerHTML = `${icon(timer.running ? 'pause' : 'play', 20)} <span>${timer.running ? 'Pause' : 'Start'}</span>`;
  }
  rootEl.querySelectorAll('.timer-tab').forEach((tab) => {
    const active = tab.dataset.phase === timer.phase;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  rootEl.querySelectorAll('.session-dot').forEach((dot, index) => {
    dot.classList.toggle('filled', index < (timer.round % 4 || (timer.round ? 4 : 0)));
  });
}

function beep(enabled) {
  if (!enabled) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 660;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.42);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.45);
  osc.onended = () => ctx.close();
}

function stopTicker() {
  if (ticker) clearInterval(ticker);
  ticker = null;
  currentState.timer.running = false;
  delete currentState.timer.endAt;
}

function nextPhase(state) {
  if (state.timer.phase === 'focus') {
    state.timer.round += 1;
    state.timer.phase = state.timer.round % 4 === 0 ? 'long' : 'short';
  } else {
    state.timer.phase = 'focus';
  }
  state.timer.remaining = minutesFor(state) * 60;
}

function finish() {
  const wasFocus = currentState.timer.phase === 'focus';
  const minutes = minutesFor(currentState);
  stopTicker();
  beep(wasFocus && currentState.settings.timerSound);
  if (wasFocus) actionsRef?.onFinished(minutes);
  nextPhase(currentState);
  draw();
}

function tick() {
  const timer = currentState.timer;
  timer.remaining = Math.max(0, (timer.endAt - Date.now()) / 1000);
  draw();
  if (timer.remaining <= 0) finish();
}

function start() {
  const timer = currentState.timer;
  if (timer.running) return;
  if (timer.remaining <= 0) timer.remaining = minutesFor(currentState) * 60;
  timer.running = true;
  timer.endAt = Date.now() + timer.remaining * 1000;
  if (ticker) clearInterval(ticker);
  ticker = setInterval(tick, 200);
  draw();
}

function pause() {
  if (!currentState.timer.running) return;
  currentState.timer.remaining = Math.max(0, (currentState.timer.endAt - Date.now()) / 1000);
  stopTicker();
  draw();
}

function reset() {
  stopTicker();
  currentState.timer.remaining = minutesFor(currentState) * 60;
  draw();
}

function skip() {
  stopTicker();
  nextPhase(currentState);
  draw();
}

function setPhase(phase) {
  if (currentState.timer.phase === phase) return;
  stopTicker();
  currentState.timer.phase = phase;
  currentState.timer.remaining = minutesFor(currentState) * 60;
  draw();
}

function timeOf(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function renderFocus(root, state, actions) {
  currentState = state;
  actionsRef = actions;
  rootEl = root;

  if (!state.timer || !Number.isFinite(state.timer.remaining)) {
    state.timer = { phase: 'focus', remaining: state.settings.focusMin * 60, running: false, round: 0 };
  }
  const rounds = (state.focusSessions || []).filter((session) => session.date === state.today);

  root.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">Focus</p>
      <h1>One round at a time.</h1>
      <p>${state.settings.focusMin} minutes of work. Then a break that actually is one.</p>
    </div>
    <div class="page-grid">
      <section class="panel" aria-label="Pomodoro timer">
        <div class="timer-tabs" role="tablist" aria-label="Timer phase">
          ${PHASES.map((item) => `<button class="timer-tab" type="button" role="tab" data-phase="${item.key}" aria-selected="${item.key === state.timer.phase}">${item.label}</button>`).join('')}
        </div>
        <div class="timer-wrap">
          <svg class="timer-ring" viewBox="0 0 360 360" aria-hidden="true">
            <circle class="track" cx="180" cy="180" r="158"></circle>
            <circle class="fill" cx="180" cy="180" r="158"></circle>
          </svg>
          <div class="timer-center">
            <div class="timer-digits" role="timer" aria-live="off">25:00</div>
            <div class="timer-phase">FOCUS</div>
          </div>
        </div>
        <div class="timer-controls">
          <button class="pill pill--accent" type="button" data-action="timer-start" aria-label="Start or pause timer">${icon('play', 20)} <span>Start</span></button>
          <button class="pill" type="button" data-action="timer-reset">${icon('rotate-ccw', 20)} Reset</button>
          <button class="pill" type="button" data-action="timer-skip">${icon('skip-forward', 20)} Skip</button>
        </div>
        <div class="session-dots" aria-label="Rounds toward a long break">
          ${[0, 1, 2, 3].map(() => '<span class="session-dot"></span>').join('')}
        </div>
        <div class="lengths-toggle">
          <button class="link-button" type="button" data-action="lengths-toggle" aria-expanded="${lengthsOpen}" aria-controls="timer-settings">${lengthsOpen ? 'Hide lengths' : 'Change lengths'}</button>
        </div>
        <form class="timer-settings" id="timer-settings" ${lengthsOpen ? '' : 'hidden'}>
          <div class="field"><label for="focus-min">Focus</label><input id="focus-min" type="number" min="1" max="180" value="${state.settings.focusMin}" required></div>
          <div class="field"><label for="short-min">Short</label><input id="short-min" type="number" min="1" max="60" value="${state.settings.shortMin}" required></div>
          <div class="field"><label for="long-min">Long</label><input id="long-min" type="number" min="1" max="90" value="${state.settings.longMin}" required></div>
          <button class="pill" type="submit">Save lengths</button>
        </form>
      </section>
      <aside class="stack">
        <section class="panel">
          <p class="eyebrow">Rounds today</p>
          <div class="round-count">${rounds.length}</div>
          <div class="round-list">
            ${rounds.length ? rounds.slice(-6).reverse().map((session) => `
              <div class="round-item"><span>${timeOf(session.completedAt)}</span><strong>${session.minutes} min</strong></div>`).join('')
              : '<p class="muted">No finished rounds yet. The first one counts.</p>'}
          </div>
          <div class="rhythm">
            <p class="eyebrow">The rhythm</p>
            <p class="rhythm-line">${state.settings.focusMin} focus · ${state.settings.shortMin} short · ${state.settings.longMin} long</p>
            <p class="muted">Four focus rounds come before the long break.</p>
          </div>
        </section>
        <section class="panel panel--dark">
          <p class="eyebrow">When it ends</p>
          <h2 class="section-title">${state.settings.focusMin} minutes done. Stand up.</h2>
          <p>That line is not decoration. Move your legs.</p>
          <ul class="between-list">
            <li>${icon('check', 20)} Stand up</li>
            <li>${icon('check', 20)} Look away from the screen</li>
            <li>${icon('check', 20)} Drink some water</li>
          </ul>
        </section>
      </aside>
    </div>`;

  root.querySelector('[data-action="timer-start"]').addEventListener('click', () => {
    if (state.timer.running) pause(); else start();
  });
  root.querySelector('[data-action="timer-reset"]').addEventListener('click', reset);
  root.querySelector('[data-action="timer-skip"]').addEventListener('click', skip);
  root.querySelectorAll('.timer-tab').forEach((tab) => {
    tab.addEventListener('click', () => setPhase(tab.dataset.phase));
  });
  const toggle = root.querySelector('[data-action="lengths-toggle"]');
  toggle.addEventListener('click', () => {
    lengthsOpen = !lengthsOpen;
    const form = root.querySelector('#timer-settings');
    form.hidden = !lengthsOpen;
    toggle.textContent = lengthsOpen ? 'Hide lengths' : 'Change lengths';
    toggle.setAttribute('aria-expanded', String(lengthsOpen));
  });
  root.querySelector('#timer-settings').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = {
      focusMin: Number(root.querySelector('#focus-min').value),
      shortMin: Number(root.querySelector('#short-min').value),
      longMin: Number(root.querySelector('#long-min').value),
    };
    actions.onSettings(data);
    if (!state.timer.running) state.timer.remaining = minutesFor(state) * 60;
    draw();
  });

  draw();
}
