import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockTriggerSdk = vi.fn();
const mockConfigure = vi.fn();
const loggerInfo = vi.fn();
const loggerError = vi.fn();

vi.mock('@trigger.dev/sdk', () => ({
  configure: (...args: unknown[]) => mockConfigure(...args),
  tasks: {
    trigger: (...args: unknown[]) => mockTriggerSdk(...args)
  }
}));

vi.mock('@repo/logger', () => ({
  createLoggerClient: () => ({
    info: loggerInfo,
    warn: vi.fn(),
    error: loggerError,
    debug: vi.fn()
  })
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('triggerTask', () => {
  it('logs info with runId and returns handle on success', async () => {
    mockTriggerSdk.mockResolvedValue({ id: 'run_123' });
    const { triggerTask } = await import('../trigger');

    const result = await triggerTask('stripe-send-billing-email', {
      orgId: 'org_1',
      kind: 'active'
    } as unknown as never);

    expect(result).toEqual({ id: 'run_123' });
    expect(mockTriggerSdk).toHaveBeenCalledWith('stripe-send-billing-email', {
      orgId: 'org_1',
      kind: 'active'
    });
    expect(loggerInfo).toHaveBeenCalledWith(
      'Task dispatched',
      expect.objectContaining({
        taskId: 'stripe-send-billing-email',
        runId: 'run_123'
      })
    );
    expect(loggerError).not.toHaveBeenCalled();
  });

  it('merges context into success log', async () => {
    mockTriggerSdk.mockResolvedValue({ id: 'run_456' });
    const { triggerTask } = await import('../trigger');

    await triggerTask(
      'stripe-send-billing-email',
      { orgId: 'org_2', kind: 'past_due' } as unknown as never,
      { context: { orgId: 'org_2', eventId: 'evt_999' } }
    );

    expect(loggerInfo).toHaveBeenCalledWith(
      'Task dispatched',
      expect.objectContaining({
        taskId: 'stripe-send-billing-email',
        runId: 'run_456',
        orgId: 'org_2',
        eventId: 'evt_999'
      })
    );
  });

  it('logs error and returns null when dispatch throws, never rethrows', async () => {
    mockTriggerSdk.mockRejectedValue(new Error('Invalid API Key'));
    const { triggerTask } = await import('../trigger');

    const result = await triggerTask(
      'stripe-send-billing-email',
      { orgId: 'org_3', kind: 'canceled' } as unknown as never,
      { context: { orgId: 'org_3', eventId: 'evt_111' } }
    );

    expect(result).toBeNull();
    expect(loggerError).toHaveBeenCalledWith(
      'Task dispatch failed',
      expect.objectContaining({
        taskId: 'stripe-send-billing-email',
        error: 'Invalid API Key',
        errorName: 'Error',
        orgId: 'org_3',
        eventId: 'evt_111'
      })
    );
    expect(loggerInfo).not.toHaveBeenCalled();
  });

  it('handles non-Error throws via String() fallback', async () => {
    mockTriggerSdk.mockRejectedValue('string failure');
    const { triggerTask } = await import('../trigger');

    const result = await triggerTask('stripe-send-billing-email', {
      orgId: 'org_4',
      kind: 'active'
    } as unknown as never);

    expect(result).toBeNull();
    expect(loggerError).toHaveBeenCalledWith(
      'Task dispatch failed',
      expect.objectContaining({
        error: 'string failure',
        errorName: undefined
      })
    );
  });

  it('configures the SDK with the jobs-queue secret on module load', async () => {
    vi.resetModules();
    mockConfigure.mockClear();
    await import('../trigger');

    expect(mockConfigure).toHaveBeenCalledWith({
      accessToken: expect.any(String)
    });
  });
});
