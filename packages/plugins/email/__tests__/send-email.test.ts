import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    RESEND_API_KEY: 're_test_123',
    RESEND_FROM_EMAIL: 'Create My Next Idea <notifications@example.com>'
  }
}));

const mockSend = vi.fn();

vi.mock('resend', () => {
  return {
    Resend: function Resend() {
      return { emails: { send: mockSend } };
    }
  };
});

describe('sendEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    mockSend.mockResolvedValue({ data: { id: 'email_123' }, error: null });
  });

  it('sends email with correct params', async () => {
    const { sendEmail } = await import('../send-email');
    const reactElement = createElement('div', null, 'Hello');

    await sendEmail({
      to: 'user@example.com',
      subject: 'Test Subject',
      react: reactElement
    });

    expect(mockSend).toHaveBeenCalledWith({
      from: 'Create My Next Idea <notifications@example.com>',
      to: ['user@example.com'],
      subject: 'Test Subject',
      react: reactElement
    });
  });

  it('wraps single email in array', async () => {
    const { sendEmail } = await import('../send-email');

    await sendEmail({
      to: 'single@example.com',
      subject: 'Test',
      react: createElement('div')
    });

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['single@example.com']
      })
    );
  });

  it('passes array of emails as-is', async () => {
    const { sendEmail } = await import('../send-email');

    await sendEmail({
      to: ['a@example.com', 'b@example.com'],
      subject: 'Test',
      react: createElement('div')
    });

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['a@example.com', 'b@example.com']
      })
    );
  });

  it('returns data and error from Resend', async () => {
    const { sendEmail } = await import('../send-email');

    const result = await sendEmail({
      to: 'user@example.com',
      subject: 'Test',
      react: createElement('div')
    });

    expect(result).toEqual({ data: { id: 'email_123' }, error: null });
  });

  it('propagates Resend errors', async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { message: 'Invalid API key', name: 'validation_error' }
    });

    const { sendEmail } = await import('../send-email');

    const result = await sendEmail({
      to: 'user@example.com',
      subject: 'Test',
      react: createElement('div')
    });

    expect(result.error).toEqual({
      message: 'Invalid API key',
      name: 'validation_error'
    });
    expect(result.data).toBeNull();
  });
});
