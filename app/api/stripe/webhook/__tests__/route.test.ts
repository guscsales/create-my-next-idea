import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_SECRET_KEY: 'sk_test_123',
    STRIPE_WEBHOOK_SECRET: 'whsec_test'
  }
}));

const mockVerifyAndParse = vi.fn();
const mockSyncSubscriptionToOrg = vi.fn();
const mockApplySubscriptionDeleted = vi.fn();
const mockApplyInvoicePaymentFailed = vi.fn();
const mockFindUserIdByStripeCustomer = vi.fn();
const mockWasEventProcessed = vi.fn();
const mockRecordProcessedStripeEvent = vi.fn();
const mockDispatchBillingEmailsFromSync = vi.fn();
const mockTriggerTask = vi.fn();

class StripeSignatureVerificationErrorMock extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StripeSignatureVerificationError';
  }
}

vi.mock('@/packages/plugins/stripe', () => ({
  verifyAndParse: (...args: unknown[]) => mockVerifyAndParse(...args),
  StripeSignatureVerificationError: StripeSignatureVerificationErrorMock
}));

vi.mock('@/packages/factory/billing/services/billing-state-service', () => ({
  syncSubscriptionToOrg: (...args: unknown[]) =>
    mockSyncSubscriptionToOrg(...args),
  applySubscriptionDeleted: (...args: unknown[]) =>
    mockApplySubscriptionDeleted(...args),
  applyInvoicePaymentFailed: (...args: unknown[]) =>
    mockApplyInvoicePaymentFailed(...args),
  findUserIdByStripeCustomer: (...args: unknown[]) =>
    mockFindUserIdByStripeCustomer(...args),
  wasEventProcessed: (...args: unknown[]) => mockWasEventProcessed(...args),
  recordProcessedStripeEvent: (...args: unknown[]) =>
    mockRecordProcessedStripeEvent(...args)
}));

vi.mock('@/packages/factory/billing/services/billing-email-dispatcher', () => ({
  dispatchBillingEmailsFromSync: (...args: unknown[]) =>
    mockDispatchBillingEmailsFromSync(...args)
}));

vi.mock('@/packages/trigger/utils', () => ({
  triggerTask: (...args: unknown[]) => mockTriggerTask(...args)
}));

const { POST } = await import('../route');

function buildRequest(body = '{}', signature = 'sig_test') {
  return new NextRequest('http://localhost/api/stripe/webhook', {
    method: 'POST',
    headers: { 'stripe-signature': signature },
    body
  });
}

beforeEach(() => {
  mockVerifyAndParse.mockReset();
  mockSyncSubscriptionToOrg.mockReset();
  mockApplySubscriptionDeleted.mockReset();
  mockApplyInvoicePaymentFailed.mockReset();
  mockFindUserIdByStripeCustomer.mockReset();
  mockWasEventProcessed.mockReset();
  mockWasEventProcessed.mockResolvedValue(false);
  mockRecordProcessedStripeEvent.mockReset();
  mockRecordProcessedStripeEvent.mockResolvedValue(undefined);
  mockDispatchBillingEmailsFromSync.mockReset();
  mockDispatchBillingEmailsFromSync.mockResolvedValue(undefined);
  mockTriggerTask.mockReset();
  mockTriggerTask.mockResolvedValue({ id: 'run_1' });
});

describe('POST /api/stripe/webhook', () => {
  it('returns 400 when signature verification fails', async () => {
    mockVerifyAndParse.mockImplementation(() => {
      throw new StripeSignatureVerificationErrorMock('bad sig');
    });
    const res = await POST(buildRequest());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('invalid_signature');
  });

  it('returns 400 with parse_failed when verifyAndParse throws non-signature error', async () => {
    mockVerifyAndParse.mockImplementation(() => {
      throw new Error('not json');
    });
    const res = await POST(buildRequest());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('parse_failed');
  });

  it('short-circuits with duplicate status when event already processed', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_dup',
      type: 'customer.subscription.updated',
      data: { object: {} }
    });
    mockWasEventProcessed.mockResolvedValue(true);
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ received: true, status: 'duplicate' });
    expect(mockSyncSubscriptionToOrg).not.toHaveBeenCalled();
    expect(mockRecordProcessedStripeEvent).not.toHaveBeenCalled();
  });

  it('on subscription.updated: syncs and calls dispatcher with eventId + subscription', async () => {
    const subscription = { id: 'sub_1', customer: 'cus_1', cancel_at: 12345 };
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_1',
      type: 'customer.subscription.updated',
      data: { object: subscription }
    });
    mockSyncSubscriptionToOrg.mockResolvedValue({
      userId: 'user_1',
      previousPlanStatus: 'past_due',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockSyncSubscriptionToOrg).toHaveBeenCalledWith(subscription);
    expect(mockDispatchBillingEmailsFromSync).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user_1' }),
      { eventId: 'evt_1', subscription }
    );
    expect(mockRecordProcessedStripeEvent).toHaveBeenCalledWith(
      'evt_1',
      'customer.subscription.updated'
    );
  });

  it('on subscription.updated: skips dispatcher when sync returns null', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_2',
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_x', customer: 'cus_unknown' } }
    });
    mockSyncSubscriptionToOrg.mockResolvedValue(null);
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockDispatchBillingEmailsFromSync).not.toHaveBeenCalled();
    expect(mockRecordProcessedStripeEvent).toHaveBeenCalled();
  });

  it('on subscription.deleted: triggers canceled email with eventId context', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_del',
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_1', customer: 'cus_1' } }
    });
    mockApplySubscriptionDeleted.mockResolvedValue({ userId: 'user_2' });
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'user_2', kind: 'canceled' },
      expect.objectContaining({
        context: expect.objectContaining({
          userId: 'user_2',
          kind: 'canceled',
          eventId: 'evt_del'
        })
      })
    );
  });

  it('on invoice.payment_failed: triggers past_due email', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_inv',
      type: 'invoice.payment_failed',
      data: { object: { id: 'in_1', customer: 'cus_1' } }
    });
    mockApplyInvoicePaymentFailed.mockResolvedValue({ userId: 'user_3' });
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'user_3', kind: 'past_due' },
      expect.anything()
    );
  });

  it('on charge.failed with authentication_required: triggers failed_auth email', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_charge',
      type: 'charge.failed',
      data: {
        object: {
          failure_code: 'authentication_required',
          customer: 'cus_5',
          outcome: null
        }
      }
    });
    mockFindUserIdByStripeCustomer.mockResolvedValue('user_5');
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'user_5', kind: 'failed_auth' },
      expect.objectContaining({
        context: expect.objectContaining({ kind: 'failed_auth' })
      })
    );
  });

  it('on charge.failed with unrelated failure_code: does not trigger anything', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_charge_other',
      type: 'charge.failed',
      data: {
        object: {
          failure_code: 'expired_card',
          customer: 'cus_5',
          outcome: null
        }
      }
    });
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('returns 500 with process_failed when an inner handler throws', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_boom',
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_1', customer: 'cus_1' } }
    });
    mockSyncSubscriptionToOrg.mockRejectedValue(new Error('db down'));
    const res = await POST(buildRequest());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('process_failed');
    expect(body.eventId).toBe('evt_boom');
    expect(mockRecordProcessedStripeEvent).not.toHaveBeenCalled();
  });

  it('handles invoice.payment_succeeded as a no-op', async () => {
    mockVerifyAndParse.mockReturnValue({
      id: 'evt_pay',
      type: 'invoice.payment_succeeded',
      data: { object: {} }
    });
    const res = await POST(buildRequest());
    expect(res.status).toBe(200);
    expect(mockTriggerTask).not.toHaveBeenCalled();
    expect(mockDispatchBillingEmailsFromSync).not.toHaveBeenCalled();
    expect(mockRecordProcessedStripeEvent).toHaveBeenCalledWith(
      'evt_pay',
      'invoice.payment_succeeded'
    );
  });
});
