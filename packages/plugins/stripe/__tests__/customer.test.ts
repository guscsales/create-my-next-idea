import { beforeEach, describe, expect, it, vi } from 'vitest';

import { users } from '@/packages/plugins/database/primary/schemas/users';

vi.mock('@/env', () => ({
  env: { STRIPE_SECRET_KEY: 'sk_test_123' }
}));

const customersCreate = vi.fn();
const customersRetrieve = vi.fn();
const paymentMethodsList = vi.fn();
const invoicesList = vi.fn();

vi.mock('../client', () => ({
  getStripeClient: () => ({
    customers: {
      create: (...args: unknown[]) => customersCreate(...args),
      retrieve: (...args: unknown[]) => customersRetrieve(...args)
    },
    paymentMethods: {
      list: (...args: unknown[]) => paymentMethodsList(...args)
    },
    invoices: {
      list: (...args: unknown[]) => invoicesList(...args)
    }
  })
}));

const getSubscriptionByUserId = vi.fn();
const resolveBillingOrgIdForUser = vi.fn();
const getOwnerUserIdForOrganization = vi.fn();

vi.mock(
  '@/packages/factory/subscriptions/services/subscription-service',
  () => ({
    getSubscriptionByUserId: (...args: unknown[]) =>
      getSubscriptionByUserId(...args),
    resolveBillingOrgIdForUser: (...args: unknown[]) =>
      resolveBillingOrgIdForUser(...args),
    getOwnerUserIdForOrganization: (...args: unknown[]) =>
      getOwnerUserIdForOrganization(...args)
  })
);

const orgRow = {
  id: 'org_1',
  name: 'Acme'
};

const userRow = {
  name: 'Owner',
  email: 'owner@example.com'
};

const dbUpdateSet = vi.fn();
const dbInsertValues = vi.fn();

const mockDb = {
  select: vi.fn(() => ({
    from: (table: unknown) => ({
      where: () => ({
        limit: async () => {
          if (table === users) {
            return [userRow];
          }
          return orgRow.id ? [orgRow] : [];
        }
      })
    })
  })),
  update: () => ({
    set: (values: Record<string, unknown>) => {
      dbUpdateSet(values);
      return { where: async () => undefined };
    }
  }),
  insert: () => ({
    values: (values: Record<string, unknown>) => {
      dbInsertValues(values);
      return { onConflictDoNothing: async () => undefined };
    }
  })
};

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: mockDb
}));

const baseSub = {
  id: 'subrow_1',
  userId: 'user_1',
  plan: 'trial',
  planStatus: 'active' as const,
  trialEndsAt: null,
  currentPeriodStart: null,
  currentPeriodEnd: null,
  stripeCustomerId: null as string | null,
  stripeSubscriptionId: null as string | null,
  cancelAtPeriodEnd: false,
  cancelAt: null,
  billingCurrency: 'usd',
  createdAt: new Date(),
  updatedAt: new Date()
};

beforeEach(() => {
  customersCreate.mockReset();
  customersRetrieve.mockReset();
  paymentMethodsList.mockReset();
  invoicesList.mockReset();
  dbUpdateSet.mockReset();
  dbInsertValues.mockReset();
  getSubscriptionByUserId.mockReset();
  resolveBillingOrgIdForUser.mockReset();
  getOwnerUserIdForOrganization.mockReset();

  orgRow.id = 'org_1';
  resolveBillingOrgIdForUser.mockResolvedValue('org_1');
  getSubscriptionByUserId.mockResolvedValue({ ...baseSub });
  getOwnerUserIdForOrganization.mockResolvedValue('user_1');
});

describe('getOrCreateStripeCustomer', () => {
  it('returns existing customer id when subscription row already has one', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_existing'
    });
    const { getOrCreateStripeCustomer } = await import('../customer');
    const result = await getOrCreateStripeCustomer({ userId: 'user_1' });
    expect(result).toEqual({ customerId: 'cus_existing' });
    expect(customersCreate).not.toHaveBeenCalled();
  });

  it('creates a Stripe customer with workspace org name when subscription has no customer', async () => {
    getSubscriptionByUserId.mockResolvedValue({ ...baseSub });
    customersCreate.mockResolvedValue({ id: 'cus_new' });
    const { getOrCreateStripeCustomer } = await import('../customer');
    const result = await getOrCreateStripeCustomer({ userId: 'user_1' });
    expect(result).toEqual({ customerId: 'cus_new' });
    expect(customersCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Acme',
        email: 'owner@example.com',
        metadata: { userId: 'user_1' }
      })
    );
    expect(
      dbUpdateSet.mock.calls.some((call) => {
        const v = call[0] as Record<string, unknown>;
        return v.stripeCustomerId === 'cus_new';
      })
    ).toBe(true);
  });

  it('inserts a subscription row when missing and workspace has org without Stripe customer', async () => {
    getSubscriptionByUserId.mockResolvedValue(null);
    customersCreate.mockResolvedValue({ id: 'cus_new' });
    const { getOrCreateStripeCustomer } = await import('../customer');
    await getOrCreateStripeCustomer({ userId: 'user_1' });
    expect(dbInsertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user_1',
        stripeCustomerId: 'cus_new'
      })
    );
  });

  it('creates customer from user profile when there is no workspace org', async () => {
    resolveBillingOrgIdForUser.mockResolvedValue(null);
    getSubscriptionByUserId.mockResolvedValue(null);
    customersCreate.mockResolvedValue({ id: 'cus_solo' });
    const { getOrCreateStripeCustomer } = await import('../customer');
    const result = await getOrCreateStripeCustomer({ userId: 'user_1' });
    expect(result).toEqual({ customerId: 'cus_solo' });
    expect(customersCreate).toHaveBeenCalledWith({
      name: 'Owner',
      email: 'owner@example.com',
      metadata: { userId: 'user_1' }
    });
  });
});

describe('getSubscriptionIdForUser', () => {
  it('returns the stored subscription id from the subscription row', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: 'sub_123'
    });
    const { getSubscriptionIdForUser } = await import('../customer');
    expect(await getSubscriptionIdForUser('user_1')).toBe('sub_123');
  });

  it('returns null when subscription row has no subscription id', async () => {
    getSubscriptionByUserId.mockResolvedValue({ ...baseSub });
    const { getSubscriptionIdForUser } = await import('../customer');
    expect(await getSubscriptionIdForUser('user_1')).toBeNull();
  });
});

describe('getSubscriptionIdForOrg', () => {
  it('delegates to the organization owner user id', async () => {
    getOwnerUserIdForOrganization.mockResolvedValue('owner_9');
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      userId: 'owner_9',
      stripeSubscriptionId: 'sub_org'
    });
    const { getSubscriptionIdForOrg } = await import('../customer');
    expect(await getSubscriptionIdForOrg('org_x')).toBe('sub_org');
  });

  it('returns null when org has no owner', async () => {
    getOwnerUserIdForOrganization.mockResolvedValue(null);
    const { getSubscriptionIdForOrg } = await import('../customer');
    expect(await getSubscriptionIdForOrg('org_x')).toBeNull();
  });
});

describe('getDefaultPaymentMethod', () => {
  it('returns null when user has no Stripe customer on subscription', async () => {
    getSubscriptionByUserId.mockResolvedValue({ ...baseSub });
    const { getDefaultPaymentMethod } = await import('../customer');
    expect(await getDefaultPaymentMethod('user_1')).toBeNull();
    expect(customersRetrieve).not.toHaveBeenCalled();
  });

  it('returns shape from invoice_settings.default_payment_method when present', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x'
    });
    customersRetrieve.mockResolvedValue({
      deleted: false,
      invoice_settings: {
        default_payment_method: {
          card: {
            brand: 'visa',
            last4: '4242',
            exp_month: 12,
            exp_year: 2028
          }
        }
      }
    });
    const { getDefaultPaymentMethod } = await import('../customer');
    const result = await getDefaultPaymentMethod('user_1');
    expect(result).toEqual({
      brand: 'visa',
      last4: '4242',
      expMonth: 12,
      expYear: 2028
    });
    expect(paymentMethodsList).not.toHaveBeenCalled();
  });

  it('falls back to paymentMethods.list when no default is set', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x'
    });
    customersRetrieve.mockResolvedValue({
      deleted: false,
      invoice_settings: { default_payment_method: null }
    });
    paymentMethodsList.mockResolvedValue({
      data: [
        {
          card: {
            brand: 'mastercard',
            last4: '5555',
            exp_month: 4,
            exp_year: 2030
          }
        }
      ]
    });
    const { getDefaultPaymentMethod } = await import('../customer');
    const result = await getDefaultPaymentMethod('user_1');
    expect(result).toEqual({
      brand: 'mastercard',
      last4: '5555',
      expMonth: 4,
      expYear: 2030
    });
  });

  it('returns null when customer is deleted', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x'
    });
    customersRetrieve.mockResolvedValue({ deleted: true });
    const { getDefaultPaymentMethod } = await import('../customer');
    expect(await getDefaultPaymentMethod('user_1')).toBeNull();
  });

  it('returns null when Stripe call fails', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x'
    });
    customersRetrieve.mockRejectedValue(new Error('network'));
    const { getDefaultPaymentMethod } = await import('../customer');
    expect(await getDefaultPaymentMethod('user_1')).toBeNull();
  });
});

describe('getLatestFailedInvoice', () => {
  it('returns null when user has no subscription id', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: null
    });
    const { getLatestFailedInvoice } = await import('../customer');
    expect(await getLatestFailedInvoice('user_1')).toBeNull();
    expect(invoicesList).not.toHaveBeenCalled();
  });

  it('returns failedAt + declineReason for the latest open invoice', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: 'sub_x'
    });
    invoicesList.mockResolvedValue({
      data: [
        {
          attempt_count: 2,
          status: 'open',
          status_transitions: { finalized_at: 1700000000 },
          created: 1699999000,
          last_finalization_error: {
            message: 'Card declined · insufficient funds'
          }
        }
      ]
    });
    const { getLatestFailedInvoice } = await import('../customer');
    const result = await getLatestFailedInvoice('user_1');
    expect(result?.declineReason).toBe('Card declined · insufficient funds');
    expect(result?.failedAt).toEqual(new Date(1700000000 * 1000));
  });

  it('falls back to "Card declined" when no error message is present', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: 'sub_x'
    });
    invoicesList.mockResolvedValue({
      data: [
        {
          attempt_count: 1,
          status: 'open',
          status_transitions: { finalized_at: 1700000000 },
          created: 1699999000
        }
      ]
    });
    const { getLatestFailedInvoice } = await import('../customer');
    const result = await getLatestFailedInvoice('user_1');
    expect(result?.declineReason).toBe('Card declined');
  });

  it('returns null when no failed invoice exists', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: 'sub_x'
    });
    invoicesList.mockResolvedValue({
      data: [
        {
          attempt_count: 0,
          status: 'paid',
          status_transitions: { finalized_at: 1700000000 },
          created: 1699999000
        }
      ]
    });
    const { getLatestFailedInvoice } = await import('../customer');
    expect(await getLatestFailedInvoice('user_1')).toBeNull();
  });

  it('returns null when Stripe call fails', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: 'sub_x'
    });
    invoicesList.mockRejectedValue(new Error('network'));
    const { getLatestFailedInvoice } = await import('../customer');
    expect(await getLatestFailedInvoice('user_1')).toBeNull();
  });
});
