import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  limit: vi.fn()
};

const mockSendVerificationEmail = vi.fn();

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: mockDb
}));

vi.mock('@/packages/plugins/database/primary/schema-map', () => ({
  schema: {
    users: {
      id: 'id',
      email: 'email',
      emailVerified: 'email_verified'
    }
  }
}));

vi.mock('drizzle-orm', () => ({
  eq: (col: string, val: string) => ({ col, val })
}));

vi.mock('@/packages/plugins/auth/auth', () => ({
  auth: {
    api: {
      sendVerificationEmail: (...args: unknown[]) =>
        mockSendVerificationEmail(...args)
    }
  }
}));

vi.mock('@/env', () => ({
  env: {}
}));

const { POST } = await import('../route');

function createRequest(url: string, init?: Parameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(url, 'http://localhost:2609'), init);
}

function createParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('POST /api/users/[id]/resend-verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should send verification email for unverified user', async () => {
    mockDb.limit.mockResolvedValue([
      { email: 'john@example.com', emailVerified: false }
    ]);
    mockSendVerificationEmail.mockResolvedValue(undefined);

    const response = await POST(
      createRequest('/api/users/u1/resend-verification', { method: 'POST' }),
      createParams('u1')
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(mockSendVerificationEmail).toHaveBeenCalledWith({
      body: { email: 'john@example.com' }
    });
  });

  it('should return 404 when user not found', async () => {
    mockDb.limit.mockResolvedValue([]);

    const response = await POST(
      createRequest('/api/users/nonexistent/resend-verification', {
        method: 'POST'
      }),
      createParams('nonexistent')
    );

    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.error).toBe('User not found');
  });

  it('should return 400 when email is already verified', async () => {
    mockDb.limit.mockResolvedValue([
      { email: 'john@example.com', emailVerified: true }
    ]);

    const response = await POST(
      createRequest('/api/users/u1/resend-verification', { method: 'POST' }),
      createParams('u1')
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('Email is already verified');
    expect(mockSendVerificationEmail).not.toHaveBeenCalled();
  });
});
