import { describe, expect, it } from 'vitest';
import { app } from '../../../index';

/**
 * Route-level validation tests. These exercise the real `app` (which wires the
 * global error handler + the auth module) via `app.handle`. Only the validation
 * branch is covered here — it returns 400 BEFORE any DB/Better Auth call, so no
 * database is required. The happy path lives in the integration suite.
 */
async function postSignup(body: unknown) {
  return app.handle(
    new Request('http://localhost/api/auth/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
  );
}

describe('POST /api/auth/signup validation', () => {
  it('returns 400 with the full Zod issues array when the body is empty', async () => {
    const res = await postSignup({});
    expect(res.status).toBe(400);

    const json = (await res.json()) as { error: unknown };
    expect(Array.isArray(json.error)).toBe(true);

    const issues = json.error as Array<Record<string, unknown>>;
    // email, name, organizationName are all required -> at least 3 issues
    expect(issues.length).toBeGreaterThanOrEqual(3);
    for (const issue of issues) {
      expect(issue).toHaveProperty('message');
      expect(issue).toHaveProperty('path');
    }
  });

  it('rejects an invalid email', async () => {
    const res = await postSignup({
      email: 'not-an-email',
      name: 'Someone',
      organizationName: 'Acme Inc'
    });
    expect(res.status).toBe(400);

    const json = (await res.json()) as {
      error: Array<{ path: (string | number)[] }>;
    };
    const paths = json.error.map((issue) => issue.path[0]);
    expect(paths).toContain('email');
  });

  it('rejects an organizationName shorter than 2 chars', async () => {
    const res = await postSignup({
      email: 'ok@example.com',
      name: 'Someone',
      organizationName: 'A'
    });
    expect(res.status).toBe(400);

    const json = (await res.json()) as {
      error: Array<{ path: (string | number)[] }>;
    };
    const paths = json.error.map((issue) => issue.path[0]);
    expect(paths).toContain('organizationName');
  });

  it('rejects a missing name', async () => {
    const res = await postSignup({
      email: 'ok@example.com',
      organizationName: 'Acme Inc'
    });
    expect(res.status).toBe(400);

    const json = (await res.json()) as {
      error: Array<{ path: (string | number)[] }>;
    };
    const paths = json.error.map((issue) => issue.path[0]);
    expect(paths).toContain('name');
  });

  it('rejects a password shorter than 8 chars', async () => {
    const res = await postSignup({
      email: 'ok@example.com',
      name: 'Someone',
      organizationName: 'Acme Inc',
      password: 'short'
    });
    expect(res.status).toBe(400);

    const json = (await res.json()) as {
      error: Array<{ path: (string | number)[] }>;
    };
    const paths = json.error.map((issue) => issue.path[0]);
    expect(paths).toContain('password');
  });
});
