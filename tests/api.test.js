import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';

let app;
let db;
let ensureProfile;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.DB_PATH = ':memory:';
  process.env.APP_ORIGIN = 'http://localhost:3000';
  ({ app } = await import('../server/index.js'));
  ({ db } = await import('../server/db.js'));
  ({ ensureProfile } = await import('../server/services/seed.js'));
});

beforeEach(() => {
  db.exec(`
    DELETE FROM badges; DELETE FROM goals; DELETE FROM notes; DELETE FROM train_entries;
    DELETE FROM focus_sessions; DELETE FROM completions; DELETE FROM day_totals;
    DELETE FROM tasks; DELETE FROM settings; DELETE FROM users;
  `);
  ensureProfile();
});

describe('first boot', () => {
  it('creates an empty profile and the 17-block schedule', async () => {
    const settings = await request(app).get('/api/settings').expect(200);
    expect(settings.body.name).toBeNull();
    expect(settings.body.focusMin).toBe(25);

    const tasks = await request(app).get('/api/tasks').expect(200);
    expect(tasks.body).toHaveLength(17);
    expect(tasks.body[0].startTime).toBe('06:00');
    expect(tasks.body[16].startTime).toBe('22:00');
  });

  it('saves a name and keeps it in the database', async () => {
    await request(app).patch('/api/settings').send({ name: 'Dilan Perera' }).expect(200);
    const settings = await request(app).get('/api/settings').expect(200);
    expect(settings.body.name).toBe('Dilan Perera');
    expect(db.prepare('SELECT name FROM users WHERE id = 1').get().name).toBe('Dilan Perera');
  });
});

describe('completions', () => {
  it('ticking twice is idempotent', async () => {
    const tasks = await request(app).get('/api/tasks').expect(200);
    const id = tasks.body[0].id;
    const date = '2024-01-15';

    await request(app).put(`/api/days/${date}/completions/${id}`).expect(200);
    await request(app).put(`/api/days/${date}/completions/${id}`).expect(200);

    const day = await request(app).get(`/api/days/${date}`).expect(200);
    expect(day.body.completed).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS count FROM completions').get().count).toBe(1);
  });

  it('keeps a past total when a task is deleted', async () => {
    const tasks = await request(app).get('/api/tasks').expect(200);
    const date = '2024-01-31';
    for (const task of tasks.body.slice(0, 9)) {
      await request(app).put(`/api/days/${date}/completions/${task.id}`).expect(200);
    }
    await request(app).delete(`/api/tasks/${tasks.body[0].id}`).expect(200);

    const day = await request(app).get(`/api/days/${date}`).expect(200);
    expect(day.body.total).toBe(17);
    expect(day.body.completed).toBe(9);
    expect(day.body.progress).toBe(53);
    expect(day.body.productive).toBe(true);
  });
});

describe('calendar maths', () => {
  it('carries a streak across a month boundary', async () => {
    const tasks = await request(app).get('/api/tasks').expect(200);
    for (const date of ['2024-01-31', '2024-02-01', '2024-02-02']) {
      for (const task of tasks.body.slice(0, 9)) {
        await request(app).put(`/api/days/${date}/completions/${task.id}`).expect(200);
      }
    }
    const stats = await request(app).get('/api/stats?date=2024-02-02').expect(200);
    expect(stats.body.streak).toBe(3);
    expect(stats.body.bestStreak).toBe(3);
  });

  it('builds February 2024 with 29 days and the right first weekday', async () => {
    const month = await request(app).get('/api/days?month=2024-02').expect(200);
    expect(month.body).toHaveLength(29);
    expect(month.body[0].date).toBe('2024-02-01');
    expect(month.body[0].weekday).toBe(3); // Thursday, with Monday as 0
    expect(month.body[28].date).toBe('2024-02-29');
  });
});

describe('backup and validation', () => {
  it('rejects malformed JSON on import', async () => {
    const result = await request(app)
      .post('/api/import')
      .set('Content-Type', 'application/json')
      .send('{bad json')
      .expect(422);
    expect(result.body.error.code).toBe('parse_error');
  });

  it('returns field errors for invalid bodies', async () => {
    const result = await request(app).post('/api/goals').send({ date: '2024-01-15', text: '' }).expect(422);
    expect(result.body.error.code).toBe('validation_error');
    expect(result.body.error.fields.text).toBeTruthy();
  });
});
