import { describe, expect, it } from 'vitest';
import { app } from '../index';

describe('GET /health', () => {
  it('returns { status: ok } with 200', async () => {
    const res = await app.handle(new Request('http://localhost/health'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});
