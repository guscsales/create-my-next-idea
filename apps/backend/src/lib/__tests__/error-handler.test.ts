import { Elysia } from 'elysia';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../error-handler';
import {
  ConflictError,
  ForbiddenError,
  LimitReachedError,
  NotFoundError,
  UnauthorizedError
} from '../errors';

// A throwaway app that wires the shared error handler and exposes one route per
// error class so we can assert the exact status + body shape the handler maps.
const bodySchema = z.object({
  name: z.string(),
  age: z.number()
});

const app = new Elysia()
  .use(errorHandler)
  .get('/unauthorized', () => {
    throw new UnauthorizedError('nope');
  })
  .get('/forbidden', () => {
    throw new ForbiddenError('nope');
  })
  .get('/not-found', () => {
    throw new NotFoundError('missing');
  })
  .get('/conflict', () => {
    throw new ConflictError('dupe');
  })
  .get('/limit', () => {
    throw new LimitReachedError({
      code: 'LIMIT_REACHED',
      key: 'contents_per_month',
      planId: 'starter',
      limit: 10,
      used: 10
    });
  })
  .get('/boom', () => {
    throw new Error('unexpected');
  })
  // Real Zod-validated route: parse the body and let the ZodError surface to
  // the handler so we can prove the full issues array comes back.
  .post('/validate', ({ body }) => {
    bodySchema.parse(body);
    return { ok: true };
  });

async function call(pathname: string, init?: RequestInit) {
  return app.handle(new Request(`http://localhost${pathname}`, init));
}

describe('errorHandler', () => {
  it('maps UnauthorizedError to 401 { error: "unauthorized" }', async () => {
    const res = await call('/unauthorized');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'unauthorized' });
  });

  it('maps ForbiddenError to 403 { error: "forbidden" }', async () => {
    const res = await call('/forbidden');
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'forbidden' });
  });

  it('maps NotFoundError to 404 { error: "not_found" }', async () => {
    const res = await call('/not-found');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });

  it('maps ConflictError to 409 { error: "conflict" }', async () => {
    const res = await call('/conflict');
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'conflict' });
  });

  it('maps LimitReachedError to 402 with its exact payload fields', async () => {
    const res = await call('/limit');
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({
      code: 'LIMIT_REACHED',
      key: 'contents_per_month',
      planId: 'starter',
      limit: 10,
      used: 10
    });
  });

  it('maps an unknown error to 500 { error: "internal_error" }', async () => {
    const res = await call('/boom');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'internal_error' });
  });

  it('maps a Zod validation failure to 400 with the full issues array', async () => {
    const res = await call('/validate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // name is a number (should be string) and age is missing -> 2 issues
      body: JSON.stringify({ name: 123 })
    });

    expect(res.status).toBe(400);

    const body = (await res.json()) as { error: unknown };
    expect(Array.isArray(body.error)).toBe(true);

    const issues = body.error as Array<Record<string, unknown>>;
    expect(issues.length).toBeGreaterThanOrEqual(2);
    for (const issue of issues) {
      expect(issue).toHaveProperty('message');
      expect(issue).toHaveProperty('path');
    }
  });
});
