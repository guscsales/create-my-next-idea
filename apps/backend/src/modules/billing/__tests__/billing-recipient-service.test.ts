import { beforeEach, describe, expect, it, vi } from 'vitest';

const getUserLocale = vi.fn();

vi.mock('../../metadata/factory', () => ({
  getAccountService: () => ({
    getUserLocale: (...args: unknown[]) => getUserLocale(...args)
  })
}));

const { BillingRecipientService } = await import(
  '../billing-recipient-service'
);

type Repo = {
  findUserProfile: ReturnType<typeof vi.fn>;
  findByUserId: ReturnType<typeof vi.fn>;
  findOwnerUserId: ReturnType<typeof vi.fn>;
};

function makeService() {
  const repo: Repo = {
    findUserProfile: vi.fn(),
    findByUserId: vi.fn(),
    findOwnerUserId: vi.fn()
  };
  // biome-ignore lint/suspicious/noExplicitAny: injecting a repository test double
  const service = new BillingRecipientService(repo as any);
  return { service, repo };
}

beforeEach(() => {
  getUserLocale.mockReset();
  getUserLocale.mockResolvedValue(null);
});

describe('getBillingRecipientForUser', () => {
  it('returns null when the user does not exist', async () => {
    const { service, repo } = makeService();
    repo.findUserProfile.mockResolvedValue(null);
    expect(await service.getBillingRecipientForUser('nope')).toBeNull();
  });

  it('resolves the recipient with plan + en locale by default', async () => {
    const { service, repo } = makeService();
    repo.findUserProfile.mockResolvedValue({
      id: 'u1',
      name: 'Owner',
      email: 'owner@example.com'
    });
    repo.findByUserId.mockResolvedValue({ plan: 'pro', planStatus: 'active' });

    const recipient = await service.getBillingRecipientForUser('u1');
    expect(recipient).toEqual({
      email: 'owner@example.com',
      name: 'Owner',
      locale: 'en',
      planId: 'pro',
      planName: 'Pro',
      planStatus: 'active',
      userId: 'u1'
    });
  });

  it('maps a pt-* locale to pt', async () => {
    const { service, repo } = makeService();
    repo.findUserProfile.mockResolvedValue({
      id: 'u2',
      name: 'Dono',
      email: 'dono@example.com'
    });
    repo.findByUserId.mockResolvedValue(null);
    getUserLocale.mockResolvedValue('pt-BR');

    const recipient = await service.getBillingRecipientForUser('u2');
    expect(recipient?.locale).toBe('pt');
    // no subscription → defaults to trial / active
    expect(recipient?.planId).toBe('trial');
    expect(recipient?.planStatus).toBe('active');
  });
});

describe('getBillingRecipientForOrg', () => {
  it('returns null when the org has no owner', async () => {
    const { service, repo } = makeService();
    repo.findOwnerUserId.mockResolvedValue(null);
    expect(await service.getBillingRecipientForOrg('org_x')).toBeNull();
  });

  it('resolves the recipient via the org owner', async () => {
    const { service, repo } = makeService();
    repo.findOwnerUserId.mockResolvedValue('owner_1');
    repo.findUserProfile.mockResolvedValue({
      id: 'owner_1',
      name: 'Owner',
      email: 'owner@example.com'
    });
    repo.findByUserId.mockResolvedValue({
      plan: 'starter',
      planStatus: 'active'
    });

    const recipient = await service.getBillingRecipientForOrg('org_x');
    expect(recipient?.userId).toBe('owner_1');
    expect(recipient?.planId).toBe('starter');
  });
});
