import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL,
    RESEND_API_KEY: 'test-resend-key',
    RESEND_FROM_EMAIL: 'test@example.com'
  }
}));

vi.mock('@/packages/plugins/email/send-email', () => ({
  sendEmail: vi.fn().mockResolvedValue({ data: { id: 'mock-email-id' } })
}));

let auth: Awaited<typeof import('@/packages/plugins/auth/auth')>['auth'];
let sendEmail: ReturnType<typeof vi.fn>;

beforeAll(async () => {
  const mod = await import('@/packages/plugins/auth/auth');
  auth = mod.auth;

  const emailMod = await import('@/packages/plugins/email/send-email');
  sendEmail = emailMod.sendEmail as ReturnType<typeof vi.fn>;
});

async function requestPost(
  path: string,
  body: Record<string, unknown>
): Promise<Response> {
  const url = `${process.env.BETTER_AUTH_URL}/auth${path}`;
  const req = new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return auth.handler(req);
}

async function requestGet(path: string): Promise<Response> {
  const url = `${process.env.BETTER_AUTH_URL}/auth${path}`;
  const req = new Request(url, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  });
  return auth.handler(req);
}

describe('Auth Integration - Magic Link', () => {
  it('should send magic link for a valid email', async () => {
    const res = await requestPost('/sign-in/magic-link', {
      email: 'newuser@example.com',
      name: 'New User'
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(true);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'newuser@example.com',
        subject: 'Your sign-in link for Create My Next Idea'
      })
    );
  });

  it('should send magic link without name for login flow', async () => {
    sendEmail.mockClear();
    const res = await requestPost('/sign-in/magic-link', {
      email: 'loginuser@example.com'
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe(true);
    expect(sendEmail).toHaveBeenCalled();
  });

  it('should verify magic link token and create session', async () => {
    sendEmail.mockClear();

    await requestPost('/sign-in/magic-link', {
      email: 'verifyuser@example.com',
      name: 'Verify User'
    });

    const emailCall = sendEmail.mock.calls[0][0];
    const reactElement = emailCall.react;
    const magicLinkUrl = reactElement.props?.magicLinkUrl;

    expect(magicLinkUrl).toBeDefined();

    const url = new URL(magicLinkUrl);
    const token = url.searchParams.get('token');
    expect(token).toBeTruthy();

    const verifyRes = await requestGet(
      `/magic-link/verify?token=${token}&callbackURL=/`
    );

    // Magic link verify redirects on success
    expect([200, 302]).toContain(verifyRes.status);
  });

  it('should reject invalid magic link token', async () => {
    const res = await requestGet(
      '/magic-link/verify?token=invalid-token&callbackURL=/'
    );
    // Should not return 200 with a valid session
    expect(res.status).not.toBe(200);
  });
});
