import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenError, UnauthorizedError } from '../errors';

// Mock the Better Auth instance so the guards never boot the real server or
// touch the database. `../../modules/auth/auth` resolves to the same absolute
// file that `guards.ts` imports as `../modules/auth/auth`, so the mock applies.
const mockGetSession = vi.fn();
vi.mock('../../modules/auth/auth', () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args)
    }
  }
}));

beforeEach(() => {
  mockGetSession.mockReset();
});

function sessionFor(role: string | null) {
  return {
    user: { id: 'u1', name: 'Test User', email: 't@test.com', role },
    session: { id: 's1' }
  };
}

describe('requireSession', () => {
  it('throws UnauthorizedError when there is no session', async () => {
    mockGetSession.mockResolvedValue(null);
    const { requireSession } = await import('../guards');

    await expect(requireSession(new Headers())).rejects.toBeInstanceOf(
      UnauthorizedError
    );
  });

  it('passes the request headers through to getSession', async () => {
    mockGetSession.mockResolvedValue(sessionFor('user'));
    const { requireSession } = await import('../guards');

    const headers = new Headers({ cookie: 'x=1' });
    await requireSession(headers);

    expect(mockGetSession).toHaveBeenCalledWith({ headers });
  });

  it('returns the raw session when authenticated', async () => {
    mockGetSession.mockResolvedValue(sessionFor('admin'));
    const { requireSession } = await import('../guards');

    const session = await requireSession(new Headers());
    expect(session.user.id).toBe('u1');
    expect(session.user.email).toBe('t@test.com');
    // Backend guards stay raw: no `initials`/`organization` enrichment (that
    // lives in the web-app display layer).
    expect((session.user as Record<string, unknown>).initials).toBeUndefined();
  });
});

describe('requireAbility', () => {
  it('throws UnauthorizedError when there is no session', async () => {
    mockGetSession.mockResolvedValue(null);
    const { requireAbility } = await import('../guards');

    await expect(
      requireAbility(new Headers(), 'read', 'Dashboard')
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('allows an admin to manage everything', async () => {
    mockGetSession.mockResolvedValue(sessionFor('admin'));
    const { requireAbility } = await import('../guards');

    const session = await requireAbility(
      new Headers(),
      'manage',
      'Organization'
    );
    expect(session.user.role).toBe('admin');
  });

  it('forbids a user-role from an admin-only subject (Dashboard)', async () => {
    mockGetSession.mockResolvedValue(sessionFor('user'));
    const { requireAbility } = await import('../guards');

    await expect(
      requireAbility(new Headers(), 'read', 'Dashboard')
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('forbids a user-role from managing an Organization', async () => {
    mockGetSession.mockResolvedValue(sessionFor('user'));
    const { requireAbility } = await import('../guards');

    await expect(
      requireAbility(new Headers(), 'manage', 'Organization')
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('allows a user-role to read Content', async () => {
    mockGetSession.mockResolvedValue(sessionFor('user'));
    const { requireAbility } = await import('../guards');

    const session = await requireAbility(new Headers(), 'read', 'Content');
    expect(session.user.role).toBe('user');
  });

  it('defaults a null role to `user` (forbidden on Dashboard)', async () => {
    mockGetSession.mockResolvedValue(sessionFor(null));
    const { requireAbility } = await import('../guards');

    await expect(
      requireAbility(new Headers(), 'read', 'Dashboard')
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
