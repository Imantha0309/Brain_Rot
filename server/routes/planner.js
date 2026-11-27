import { Router } from 'express';
import { db } from '../db.js';
import { ApiError } from '../middleware/errors.js';
import { validate } from '../middleware/validate.js';
import {
  planApplyBody,
  planBody,
  paramsPlanId,
  plannerAnswersSchema,
} from '../schemas.js';
import { ensureProfile } from '../services/seed.js';
import { syncDayTotal } from '../services/days.js';
import { evaluateBadges } from '../services/badges.js';
import { buildPlan, CHRONOTYPES, validateDayWindow } from '../../src/planner/engine.js';
import { TASK_LIBRARY } from '../../src/data/taskLibrary.js';
import { CAREER_ANSWERS } from '../../src/data/careerProfiles.js';

const router = Router();
const UNDO_MS = 30_000;

function settingsRow() {
  return db.prepare('SELECT * FROM settings WHERE user_id = 1').get();
}

export function guardDayWindow(req, res, next) {
  const start = String(req.body?.dayStart || '06:00');
  const end = String(req.body?.dayEnd || '22:00');
  const check = validateDayWindow(start, end);
  if (!check.ok) {
    return next(new ApiError(422, 'day_window', check.message, { dayEnd: check.message }));
  }
  return next();
}

function defaultAnswers(row = settingsRow()) {
  return {
    career: CAREER_ANSWERS[0],
    chronotype: CHRONOTYPES[0],
    dayStart: row?.day_start || '06:00',
    dayEnd: row?.day_end || '22:00',
    focusHours: 3,
    obstacle: '',
    goals: [],
    seed: 1,
  };
}

function storedAnswers() {
  const row = db.prepare('SELECT answers FROM planner_answers WHERE user_id = 1').get();
  if (!row) return null;
  try {
    return JSON.parse(row.answers || '{}');
  } catch {
    return null;
  }
}

function readAnswers() {
  const base = defaultAnswers();
  const parsed = plannerAnswersSchema.safeParse({ ...base, ...(storedAnswers() || {}) });
  return parsed.success ? parsed.data : base;
}

function planView(row) {
  const read = (value, fallback) => {
    try {
      return JSON.parse(value || fallback);
    } catch {
      return JSON.parse(fallback);
    }
  };
  return {
    id: row.id,
    date: row.date,
    answers: read(row.answers, '{}'),
    blocks: read(row.blocks, '[]'),
    reasons: read(row.reasons, '[]'),
    warnings: read(row.warnings, '[]'),
    createdAt: row.created_at,
    appliedAt: row.applied_at,
  };
}

function prunePlans() {
  db.prepare(`
    DELETE FROM plans WHERE user_id = 1 AND id NOT IN (
      SELECT id FROM plans WHERE user_id = 1 ORDER BY created_at DESC, id DESC LIMIT 10
    )
  `).run();
}

function taskView(row) {
  return {
    id: row.id,
    clientId: row.client_id,
    title: row.title,
    startTime: row.start_time,
    durationMin: row.duration_min,
    category: row.category,
    art: row.art,
    description: row.description,
    details: JSON.parse(row.details || '[]'),
    position: row.position,
    archived: Boolean(row.archived),
  };
}

function snapshotView(row) {
  return {
    id: row.id,
    clientId: row.client_id,
    title: row.title,
    startTime: row.start_time,
    durationMin: row.duration_min,
    category: row.category,
    art: row.art,
    description: row.description,
    details: row.details,
    position: row.position,
  };
}

function clipped(value, max) {
  return String(value ?? '').slice(0, max);
}

function taskFromBlock(block, index, prefix) {
  const details = [block.why, block.where]
    .filter(Boolean)
    .map((line) => clipped(line, 300))
    .slice(0, 5);
  return {
    clientId: `${prefix}-${index + 1}`,
    title: clipped(block.title, 120),
    startTime: block.startTime,
    durationMin: Math.max(1, Math.min(600, Math.round(block.durationMin))),
    category: clipped(block.category, 60),
    art: clipped(block.art, 60),
    description: clipped(block.description || block.reason || block.why, 600),
    details,
    position: index + 1,
  };
}

const insertTask = db.prepare(`
  INSERT INTO tasks
    (user_id, client_id, title, start_time, duration_min, category, art, description, details, position)
  VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const restoreTask = db.prepare(`
  UPDATE tasks SET
    client_id = ?, title = ?, start_time = ?, duration_min = ?, category = ?, art = ?,
    description = ?, details = ?, position = ?, archived = 0
  WHERE id = ? AND user_id = 1
`);

function activeTasks() {
  return db.prepare(`
    SELECT * FROM tasks WHERE user_id = 1 AND archived = 0 ORDER BY position, id
  `).all().map(taskView);
}

router.get('/library', (req, res) => {
  res.json(TASK_LIBRARY);
});

router.get('/planner/answers', (req, res) => {
  ensureProfile();
  res.json(readAnswers());
});

router.put('/planner/answers', guardDayWindow, validate(plannerAnswersSchema), (req, res) => {
  ensureProfile();
  const answers = req.body;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO planner_answers (user_id, answers, updated_at) VALUES (1, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET answers = excluded.answers, updated_at = excluded.updated_at
  `).run(JSON.stringify(answers), now);
  res.json(answers);
});

router.post('/plans', guardDayWindow, validate(planBody), (req, res) => {
  ensureProfile();
  const { date, ...answers } = req.body;
  const plan = buildPlan(answers, TASK_LIBRARY);
  const now = new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO plans
      (user_id, date, answers, blocks, reasons, warnings, created_at, applied_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, NULL)
  `).run(
    date,
    JSON.stringify(answers),
    JSON.stringify(plan.blocks),
    JSON.stringify(plan.reasons),
    JSON.stringify(plan.warnings),
    now,
  );
  prunePlans();
  const row = db.prepare('SELECT * FROM plans WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(planView(row));
});

router.get('/plans', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM plans WHERE user_id = 1 ORDER BY created_at DESC, id DESC LIMIT 10
  `).all();
  res.json(rows.map(planView));
});

router.post('/plans/:id/apply', validate(planApplyBody), validate(paramsPlanId, 'params'), (req, res) => {
  ensureProfile();
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM plans WHERE id = ? AND user_id = 1').get(id);
  if (!row) {
    return res.status(404).json({ error: { code: 'not_found', message: 'That plan is gone.' } });
  }

  const date = req.body.date || row.date;
  const now = new Date().toISOString();
  const prefix = `plan-${id}-${Date.now()}-${db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE user_id = 1').get().count}`;
  const snapshot = db.prepare(`
    SELECT * FROM tasks WHERE user_id = 1 AND archived = 0 ORDER BY position, id
  `).all().map(snapshotView);
  const plan = planView(row);

  const apply = db.transaction(() => {
    db.prepare('UPDATE tasks SET archived = 1 WHERE user_id = 1 AND archived = 0').run();
    plan.blocks.forEach((block, index) => {
      const task = taskFromBlock(block, index, prefix);
      insertTask.run(
        task.clientId, task.title, task.startTime, task.durationMin,
        task.category, task.art, task.description, JSON.stringify(task.details), task.position,
      );
    });
    db.prepare(`
      INSERT INTO plan_snapshots (plan_id, user_id, date, prefix, tasks, created_at)
      VALUES (?, 1, ?, ?, ?, ?)
      ON CONFLICT(plan_id) DO UPDATE SET
        user_id = excluded.user_id, date = excluded.date, prefix = excluded.prefix,
        tasks = excluded.tasks, created_at = excluded.created_at
    `).run(id, date, prefix, JSON.stringify(snapshot), now);
    db.prepare('UPDATE plans SET applied_at = ? WHERE id = ? AND user_id = 1').run(now, id);
    syncDayTotal(date);
  });
  apply();

  res.json({ ok: true, tasks: activeTasks(), badges: evaluateBadges(date), appliedAt: now });
});

router.post('/plans/:id/undo', validate(paramsPlanId, 'params'), (req, res) => {
  ensureProfile();
  const id = Number(req.params.id);
  const snapshot = db.prepare('SELECT * FROM plan_snapshots WHERE plan_id = ? AND user_id = 1').get(id);
  if (!snapshot) {
    return res.status(404).json({ error: { code: 'not_found', message: 'There is nothing to undo.' } });
  }
  if (Date.now() - Date.parse(snapshot.created_at) > UNDO_MS) {
    db.prepare('DELETE FROM plan_snapshots WHERE plan_id = ?').run(id);
    return res.status(410).json({ error: { code: 'undo_expired', message: 'That undo window has passed.' } });
  }

  let saved = [];
  try {
    saved = JSON.parse(snapshot.tasks || '[]');
  } catch {
    saved = [];
  }
  const plan = db.prepare('SELECT * FROM plans WHERE id = ? AND user_id = 1').get(id);
  const date = req.body?.date || plan?.date || snapshot.date;

  const undo = db.transaction(() => {
    db.prepare('DELETE FROM tasks WHERE user_id = 1 AND client_id LIKE ?').run(`${snapshot.prefix}-%`);
    saved.forEach((task) => {
      restoreTask.run(
        task.clientId ?? null, task.title, task.startTime, task.durationMin,
        task.category, task.art, task.description,
        JSON.stringify(task.details || []), task.position, task.id,
      );
    });
    db.prepare('UPDATE plans SET applied_at = NULL WHERE id = ? AND user_id = 1').run(id);
    db.prepare('DELETE FROM plan_snapshots WHERE plan_id = ?').run(id);
    syncDayTotal(date);
  });
  undo();

  res.json({ ok: true, undone: true, tasks: activeTasks(), badges: evaluateBadges(date) });
});

export default router;
