import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: { TRIGGER_SECRET_KEY: 'tr_dev_test' }
}));

const mockTriggerTask = vi.fn();

vi.mock('@/packages/trigger/utils', () => ({
  triggerTask: (...args: unknown[]) => mockTriggerTask(...args)
}));

beforeEach(() => {
  mockTriggerTask.mockReset();
  mockTriggerTask.mockResolvedValue({ id: 'run_1' });
});

describe('dispatchBillingEmailsFromSync', () => {
  it('dispatches active email when planStatus transitions to active', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync({
      userId: 'org_1',
      previousPlanStatus: 'past_due',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });

    expect(mockTriggerTask).toHaveBeenCalledTimes(1);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'org_1', kind: 'active' },
      expect.objectContaining({
        context: expect.objectContaining({
          userId: 'org_1',
          kind: 'active'
        })
      })
    );
  });

  it('does not dispatch active when already active', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync({
      userId: 'org_1',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('dispatches past_due when nextPlanStatus is past_due', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync({
      userId: 'org_2',
      previousPlanStatus: 'active',
      nextPlanStatus: 'past_due',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });

    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'org_2', kind: 'past_due' },
      expect.objectContaining({
        context: expect.objectContaining({ kind: 'past_due' })
      })
    );
  });

  it('dispatches cancel_scheduled when cancelAtPeriodEnd transitions false→true with cancel_at', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync(
      {
        userId: 'org_3',
        previousPlanStatus: 'active',
        nextPlanStatus: 'active',
        previousCancelAtPeriodEnd: false,
        nextCancelAtPeriodEnd: true
      },
      {
        eventId: 'evt_111',
        subscription: {
          cancel_at: 1750000000
        } as unknown as Parameters<
          typeof dispatchBillingEmailsFromSync
        >[1]['subscription']
      }
    );

    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      {
        userId: 'org_3',
        kind: 'cancel_scheduled',
        cancelAt: new Date(1750000000 * 1000).toISOString()
      },
      expect.objectContaining({
        context: expect.objectContaining({
          userId: 'org_3',
          kind: 'cancel_scheduled',
          eventId: 'evt_111'
        })
      })
    );
  });

  it('omits cancelAt when subscription not provided', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync({
      userId: 'org_4',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: true
    });

    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'org_4', kind: 'cancel_scheduled', cancelAt: undefined },
      expect.anything()
    );
  });

  it('does not dispatch cancel_scheduled when cancelAt already true', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync({
      userId: 'org_5',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: true,
      nextCancelAtPeriodEnd: true
    });
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('does not dispatch cancel_scheduled on resume transition (true→false)', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync({
      userId: 'org_6',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: true,
      nextCancelAtPeriodEnd: false
    });
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('fires both active AND cancel_scheduled when both transitions happen', async () => {
    const { dispatchBillingEmailsFromSync } = await import(
      '../billing-email-dispatcher'
    );
    await dispatchBillingEmailsFromSync(
      {
        userId: 'org_7',
        previousPlanStatus: 'past_due',
        nextPlanStatus: 'active',
        previousCancelAtPeriodEnd: false,
        nextCancelAtPeriodEnd: true
      },
      {
        subscription: {
          cancel_at: 1750000000
        } as unknown as Parameters<
          typeof dispatchBillingEmailsFromSync
        >[1]['subscription']
      }
    );
    expect(mockTriggerTask).toHaveBeenCalledTimes(2);
    const kinds = mockTriggerTask.mock.calls.map(
      (call) => (call[1] as { kind: string }).kind
    );
    expect(kinds).toEqual(
      expect.arrayContaining(['active', 'cancel_scheduled'])
    );
  });
});
