import { Router } from 'express';
import { db } from '../db.js';
import { validate } from '../middleware/validate.js';
import { dateSchema, idSchema, monthSchema, paramsDate } from '../schemas.js';
import { z } from 'zod';
import { ensureDay, getDay, getMonth } from '../services/days.js';
import { evaluateBadges } from '../services/badges.js';

const router = Router();

const monthQuery = z.object({ month: monthSchema });
const dayTask = z.object({ date: dateSchema, taskId: idSchema });

router.get('/days', validate(monthQuery, 'query'), (req, res) => {
  res.json(getMonth(req.query.month));
});

router.get('/days/:date', validate(paramsDate, 'params'), (req, res) => {
  ensureDay(req.params.date);
  res.json(getDay(req.params.date));
});

router.put('/days/:date/completions/:taskId', validate(dayTask, 'params'), (req, res) => {
  const { date, taskId } = req.params;
  const task = db.prepare('SELECT title, duration_min, category FROM tasks WHERE id = ? AND user_id = 1').get(Number(taskId));
  if (!task) {
    return res.status(404).json({ error: { code: 'not_found', message: 'That block is gone.' } });
  }

  ensureDay(date);
  db.prepare(`
    INSERT OR IGNORE INTO completions
      (user_id, task_id, date, completed_at, task_title, duration_min, category)
    VALUES (1, ?, ?, ?, ?, ?, ?)
  `).run(
    Number(taskId), date, new Date().toISOString(),
    task.title, task.duration_min, task.category,
  );

  const day = getDay(date);
  res.json({ day, badges: evaluateBadges(date) });
});

router.delete('/days/:date/completions/:taskId', validate(dayTask, 'params'), (req, res) => {
  const { date, taskId } = req.params;
  ensureDay(date);
  db.prepare('DELETE FROM completions WHERE user_id = 1 AND date = ? AND task_id = ?').run(date, Number(taskId));
  res.json({ day: getDay(date) });
});

export default router;
