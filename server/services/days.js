import { db } from '../db.js';
import { monthDates, firstWeekdayMonday } from './dates.js';
import { summaryFor } from './streaks.js';

export function activeTaskCount() {
  return db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE user_id = 1 AND archived = 0').get().count;
}

// A day's total is written once. Later edits to the task list do not rewrite it.
export function ensureDay(date) {
  db.prepare(`
    INSERT OR IGNORE INTO day_totals (user_id, date, total_tasks)
    VALUES (1, ?, ?)
  `).run(date, activeTaskCount());
}

// Used only for an explicit create/reset on the date the user is working in.
export function syncDayTotal(date) {
  db.prepare(`
    INSERT INTO day_totals (user_id, date, total_tasks)
    VALUES (1, ?, ?)
    ON CONFLICT(user_id, date) DO UPDATE SET total_tasks = excluded.total_tasks
  `).run(date, activeTaskCount());
}

export function getDay(date) {
  const row = db.prepare('SELECT total_tasks FROM day_totals WHERE user_id = 1 AND date = ?').get(date);
  const completions = db.prepare(`
    SELECT task_id, task_title, duration_min, category, completed_at
    FROM completions WHERE user_id = 1 AND date = ? ORDER BY completed_at ASC
  `).all(date);
  const summary = summaryFor(completions.length, row?.total_tasks ?? 0);
  return { ...summary, date, tasks: completions };
}

export function getMonth(month) {
  const totals = new Map(
    db.prepare('SELECT date, total_tasks FROM day_totals WHERE user_id = 1 AND date LIKE ?')
      .all(`${month}%`)
      .map((row) => [row.date, row.total_tasks]),
  );
  const counts = new Map(
    db.prepare('SELECT date, COUNT(*) AS count FROM completions WHERE user_id = 1 AND date LIKE ? GROUP BY date')
      .all(`${month}%`)
      .map((row) => [row.date, row.count]),
  );

  const offset = firstWeekdayMonday(month);
  return monthDates(month).map((date, index) => ({
    date,
    weekday: (offset + index) % 7,
    ...summaryFor(counts.get(date) ?? 0, totals.get(date) ?? 0),
  }));
}

export function allDayMap() {
  const rows = db.prepare(`
    SELECT d.date, d.total_tasks AS total, COUNT(c.id) AS completed
    FROM day_totals d
    LEFT JOIN completions c ON c.user_id = d.user_id AND c.date = d.date
    WHERE d.user_id = 1
    GROUP BY d.date, d.total_tasks
  `).all();

  return Object.fromEntries(rows.map((row) => [row.date, summaryFor(row.completed, row.total)]));
}
