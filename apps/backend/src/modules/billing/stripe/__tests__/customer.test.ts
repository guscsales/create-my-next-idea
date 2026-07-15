import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: { PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123' }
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
const getOrganizationName = vi.fn();
const getUserProfile = vi.fn();
const setStripeCustomerId = vi.fn();
const createTrialWithCustomer = vi.fn();

vi.mock('../../factory', () => ({
  getSubscriptionService: () => ({
    getSubscriptionByUserId: (...args: unknown[]) =>
      getSubscriptionByUserId(...args),
    resolveBillingOrgIdForUser: (...args: unknown[]) =>
      resolveBillingOrgIdForUser(...args),
    getOwnerUserIdForOrganization: (...args: unknown[]) =>
      getOwnerUserIdForOrganization(...args),
    getOrganizationName: (...args: unknown[]) => getOrganizationName(...args),
    getUserProfile: (...args: unknown[]) => getUserProfile(...args),
    setStripeCustomerId: (...args: unknown[]) => setStripeCustomerId(...args),
    createTrialWithCustomer: (...args: unknown[]) =>
      createTrialWithCustomer(...args)
  })
}));

const baseSub = {
  id: 'subrow_1',
  userId: 'user_1',
  plan: 'trial',
  planStatus: 'active' as const,
  stripeCustomerId: null as string | null,
  stripeSubscriptionId: null as string | null
};

beforeEach(() => {
  customersCreate.mockReset();
  customersRetrieve.mockReset();
  paymentMethodsList.mockReset();
  invoicesList.mockReset();
  getSubscriptionByUserId.mockReset();
  resolveBillingOrgIdForUser.mockReset();
  getOwnerUserIdForOrganization.mockReset();
  getOrganizationName.mockReset();
  getUserProfile.mockReset();
  setStripeCustomerId.mockReset();
  createTrialWithCustomer.mockReset();

  resolveBillingOrgIdForUser.mockResolvedValue('org_1');
  getOrganizationName.mockResolvedValue('Acme');
  getUserProfile.mockResolvedValue({
    id: 'user_1',
    name: 'Owner',
    email: 'owner@example.com'
  });
  getSubscriptionByUserId.mockResolvedValue({ ...baseSub });
  getOwnerUserIdForOrganization.mockResolvedValue('user_1');
});

describe('getOrCreateStripeCustomer', () => {
  it('returns the existing customer id when the subscription already has one', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_existing'
    });
    const { getOrCreateStripeCustomer } = await import('../customer');
    const result = await getOrCreateStripeCustomer({ userId: 'user_1' });
    expect(result).toEqual({ customerId: 'cus_existing' });
    expect(customersCreate).not.toHaveBeenCalled();
  });

  it('creates a Stripe customer with the workspace org name and attaches it to the existing row', async () => {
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
    expect(setStripeCustomerId).toHaveBeenCalledWith('user_1', 'cus_new');
    expect(createTrialWithCustomer).not.toHaveBeenCalled();
  });

  it('inserts a trial subscription row when none exists', async () => {
    getSubscriptionByUserId.mockResolvedValue(null);
    customersCreate.mockResolvedValue({ id: 'cus_new' });
    const { getOrCreateStripeCustomer } = await import('../customer');
    await getOrCreateStripeCustomer({ userId: 'user_1' });
    expect(createTrialWithCustomer).toHaveBeenCalledWith('user_1', 'cus_new');
    expect(setStripeCustomerId).not.toHaveBeenCalled();
  });

  it('creates the customer from the user profile when there is no workspace org', async () => {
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
    expect(getOrganizationName).not.toHaveBeenCalled();
  });
});

describe('getSubscriptionIdForUser', () => {
  it('returns the stored subscription id', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: 'sub_123'
    });
    const { getSubscriptionIdForUser } = await import('../customer');
    expect(await getSubscriptionIdForUser('user_1')).toBe('sub_123');
  });

  it('returns null when the row has no subscription id', async () => {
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

  it('returns null when the org has no owner', async () => {
    getOwnerUserIdForOrganization.mockResolvedValue(null);
    const { getSubscriptionIdForOrg } = await import('../customer');
    expect(await getSubscriptionIdForOrg('org_x')).toBeNull();
  });
});

describe('getDefaultPaymentMethod', () => {
  it('returns null when the user has no Stripe customer', async () => {
    getSubscriptionByUserId.mockResolvedValue({ ...baseSub });
    const { getDefaultPaymentMethod } = await import('../customer');
    expect(await getDefaultPaymentMethod('user_1')).toBeNull();
    expect(customersRetrieve).not.toHaveBeenCalled();
  });

  it('returns the invoice_settings default payment method when present', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x'
    });
    customersRetrieve.mockResolvedValue({
      deleted: false,
      invoice_settings: {
        default_payment_method: {
          card: { brand: 'visa', last4: '4242', exp_month: 12, exp_year: 2028 }
        }
      }
    });
    const { getDefaultPaymentMethod } = await import('../customer');
    expect(await getDefaultPaymentMethod('user_1')).toEqual({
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
    expect(await getDefaultPaymentMethod('user_1')).toEqual({
      brand: 'mastercard',
      last4: '5555',
      expMonth: 4,
      expYear: 2030
    });
  });

  it('returns null when the customer is deleted', async () => {
    getSubscriptionByUserId.mockResolvedValue({
      ...baseSub,
      stripeCustomerId: 'cus_x'
    });
    customersRetrieve.mockResolvedValue({ deleted: true });
    const { getDefaultPaymentMethod } = await import('../customer');
    expect(await getDefaultPaymentMethod('user_1')).toBeNull();
  });

  it('returns null when the Stripe call fails', async () => {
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
  it('returns null when the user has no subscription id', async () => {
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

  it('returns null when the Stripe call fails', async () => {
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
