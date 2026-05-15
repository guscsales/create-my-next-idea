import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: 'postgres://test:test@localhost:5432/test',
    BETTER_AUTH_SECRET: 'test-secret',
    BETTER_AUTH_URL: 'http://localhost:2609',
    BETTER_AUTH_ALLOWED_ORIGINS: 'http://localhost:2609'
  }
}));

interface SelectQueue {
  rows: Array<Record<string, unknown>>;
  source?: string;
}
const selectQueue: SelectQueue[] = [];
const updateCalls: Array<{
  table: string;
  set: Record<string, unknown>;
  where?: unknown;
}> = [];

function _queue(rows: Array<Record<string, unknown>>, source?: string) {
  selectQueue.push({ rows, source });
}

function makeSelectChain() {
  return {
    from: (table: unknown) => {
      const _from = (table as { _tableName?: string })?._tableName;
      return {
        where: (_w: unknown) => ({
          limit: async () => {
            const next = selectQueue.shift();
            return next ? next.rows : [];
          }
        })
      };
    }
  };
}

vi.mock(
  '@/packages/factory/subscriptions/services/subscription-service',
  () => ({
    getSubscriptionByUserId: vi.fn(async () => null),
    resolveBillingOrgIdForUser: vi.fn(async () => null)
  })
);

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: {
    select: () => makeSelectChain(),
    update: (table: { _tableName?: string }) => ({
      set: (data: Record<string, unknown>) => ({
        where: (w: unknown) => {
          updateCalls.push({
            table: table._tableName ?? 'unknown',
            set: data,
            where: w
          });
          return Promise.resolve();
        }
      })
    })
  }
}));

vi.mock('@/packages/plugins/database/primary/schemas/organizations', () => ({
  organizations: { _tableName: 'organizations' }
}));
vi.mock('@/packages/plugins/database/primary/schemas/users', () => ({
  users: { _tableName: 'users', id: 'users.id', activeOrganizationId: 'col' }
}));
vi.mock('@/packages/plugins/database/primary/schemas/members', () => ({
  members: { _tableName: 'members', userId: 'col', organizationId: 'col' }
}));
vi.mock('@/packages/plugins/database/primary/schemas/sessions', () => ({
  sessions: { _tableName: 'sessions', id: 'col' }
}));

vi.mock('@/packages/plugins/auth/auth', () => ({
  auth: { api: { getSession: vi.fn() } }
}));

beforeEach(() => {
  selectQueue.length = 0;
  updateCalls.length = 0;
});

function makeRawSession(opts: { activeOrgId: string | null }) {
  return {
    user: {
      id: 'user_1',
      name: 'Test User',
      email: 't@test.com',
      role: 'user'
    },
    session: {
      id: 'sess_1',
      userId: 'user_1',
      activeOrganizationId: opts.activeOrgId
    }
  };
}

describe('bindSession lazy resolve', () => {
  it('keeps existing activeOrgId and loads organization without UPDATE', async () => {
    _queue([
      {
        id: 'org_a',
        plan: 'trial',
        planStatus: 'active',
        trialEndsAt: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        stripeSubscriptionId: null,
        billingCurrency: 'usd',
        cancelAtPeriodEnd: false,
        cancelAt: null
      }
    ]);
    const { bindSession } = await import('../auth-service');
    const bound = await bindSession(
      // biome-ignore lint/suspicious/noExplicitAny: shape matches Better Auth runtime
      makeRawSession({ activeOrgId: 'org_a' }) as any
    );
    expect(bound?.organization?.id).toBe('org_a');
    expect(updateCalls).toHaveLength(0);
  });

  it('resolves null activeOrgId from user.activeOrganizationId and persists', async () => {
    _queue([{ activeOrganizationId: 'org_b' }]); // user lookup
    _queue([
      {
        id: 'org_b',
        plan: 'starter',
        planStatus: 'active',
        trialEndsAt: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        stripeSubscriptionId: null,
        billingCurrency: 'usd',
        cancelAtPeriodEnd: false,
        cancelAt: null
      }
    ]);

    const { bindSession } = await import('../auth-service');
    const raw = makeRawSession({ activeOrgId: null });
    // biome-ignore lint/suspicious/noExplicitAny: shape matches Better Auth runtime
    const bound = await bindSession(raw as any);

    expect(bound?.organization?.id).toBe('org_b');
    expect(raw.session.activeOrganizationId).toBe('org_b');
    expect(updateCalls).toHaveLength(1);
    expect(updateCalls[0].table).toBe('sessions');
    expect(updateCalls[0].set).toEqual({ activeOrganizationId: 'org_b' });
  });

  it('falls back to first membership when user.activeOrganizationId is null', async () => {
    _queue([{ activeOrganizationId: null }]); // user lookup
    _queue([{ organizationId: 'org_c' }]); // membership lookup
    _queue([
      {
        id: 'org_c',
        plan: 'pro',
        planStatus: 'active',
        trialEndsAt: null,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        stripeSubscriptionId: null,
        billingCurrency: 'usd',
        cancelAtPeriodEnd: false,
        cancelAt: null
      }
    ]);

    const { bindSession } = await import('../auth-service');
    const raw = makeRawSession({ activeOrgId: null });
    // biome-ignore lint/suspicious/noExplicitAny: shape matches Better Auth runtime
    const bound = await bindSession(raw as any);

    expect(bound?.organization?.id).toBe('org_c');
    expect(raw.session.activeOrganizationId).toBe('org_c');
    expect(updateCalls).toHaveLength(1);
  });

  it('returns null organization and no UPDATE when user has no active org and no memberships', async () => {
    _queue([{ activeOrganizationId: null }]); // user lookup
    _queue([]); // membership lookup empty

    const { bindSession } = await import('../auth-service');
    const raw = makeRawSession({ activeOrgId: null });
    // biome-ignore lint/suspicious/noExplicitAny: shape matches Better Auth runtime
    const bound = await bindSession(raw as any);

    expect(bound?.organization).toBeNull();
    expect(raw.session.activeOrganizationId).toBeNull();
    expect(updateCalls).toHaveLength(0);
  });
});
