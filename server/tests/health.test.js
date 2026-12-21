import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Health and error handling', () => {
  it('GET /api/health returns 200 and status metadata', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.db).toBe('string');
    expect(typeof res.body.dbConnected).toBe('boolean');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns 404 JSON for an unknown route', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error).toContain('Route not found');
  });
});
