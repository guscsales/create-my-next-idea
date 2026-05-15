import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: 'postgresql://localhost:5432/test',
    BETTER_AUTH_SECRET: 'test-secret',
    BETTER_AUTH_URL: 'http://localhost:3000'
  }
}));

vi.mock('next/headers', () => ({
  headers: vi.fn()
}));

vi.mock('@/packages/plugins/auth/auth', () => ({
  auth: {
    api: {
      getSession: vi.fn()
    }
  }
}));

vi.mock('../organizations/services/organization-service', () => ({
  getOrganizationByApiKey: vi.fn()
}));

import { headers } from 'next/headers';
import { auth } from '@/packages/plugins/auth/auth';
import { authenticateRequest, requireAuth, requireSession } from '../core';
import { getOrganizationByApiKey } from '../organizations/services/organization-service';

const mockHeaders = headers as ReturnType<typeof vi.fn>;
const mockGetSession = auth.api.getSession as ReturnType<typeof vi.fn>;
const mockGetOrgByKey = getOrganizationByApiKey as ReturnType<typeof vi.fn>;

function _createMockHeaders(entries: Record<string, string> = {}) {
  return {
    get: (key: string) => entries[key.toLowerCase()] ?? null,
    has: (key: string) => key.toLowerCase() in entries,
    entries: () => Object.entries(entries)[Symbol.iterator]()
  };
}

const mockSession = {
  session: { id: 'session-1', userId: 'user-1' },
  user: { id: 'user-1', name: 'Test User', email: 'test@test.com' }
};

const mockOrg = {
  id: 'org-123',
  name: 'Test Org',
  slug: 'test-org',
  apiKey: 'cmni_abc123',
  createdAt: new Date(),
  updatedAt: new Date()
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('authenticateRequest', () => {
  it('should return session auth when session is valid', async () => {
    mockHeaders.mockResolvedValue(_createMockHeaders());
    mockGetSession.mockResolvedValue(mockSession);

    const result = await authenticateRequest('org-123');

    expect(result).toEqual({ type: 'session', session: mockSession });
    expect(mockGetOrgByKey).not.toHaveBeenCalled();
  });

  it('should return apiKey auth when no session but valid API key matches org', async () => {
    mockHeaders.mockResolvedValue(
      _createMockHeaders({ 'x-api-key': 'cmni_abc123' })
    );
    mockGetSession.mockResolvedValue(null);
    mockGetOrgByKey.mockResolvedValue(mockOrg);

    const result = await authenticateRequest('org-123');

    expect(result).toEqual({ type: 'apiKey', organizationId: 'org-123' });
    expect(mockGetOrgByKey).toHaveBeenCalledWith('cmni_abc123');
  });

  it('should return null when API key belongs to a different org', async () => {
    mockHeaders.mockResolvedValue(
      _createMockHeaders({ 'x-api-key': 'cmni_abc123' })
    );
    mockGetSession.mockResolvedValue(null);
    mockGetOrgByKey.mockResolvedValue(mockOrg); // org-123

    const result = await authenticateRequest('org-different');

    expect(result).toBeNull();
  });

  it('should return null when API key is invalid', async () => {
    mockHeaders.mockResolvedValue(
      _createMockHeaders({ 'x-api-key': 'cmni_invalid' })
    );
    mockGetSession.mockResolvedValue(null);
    mockGetOrgByKey.mockResolvedValue(null);

    const result = await authenticateRequest('org-123');

    expect(result).toBeNull();
  });

  it('should return null when no session and no API key', async () => {
    mockHeaders.mockResolvedValue(_createMockHeaders());
    mockGetSession.mockResolvedValue(null);

    const result = await authenticateRequest('org-123');

    expect(result).toBeNull();
    expect(mockGetOrgByKey).not.toHaveBeenCalled();
  });

  it('should prefer session auth over API key', async () => {
    mockHeaders.mockResolvedValue(
      _createMockHeaders({ 'x-api-key': 'cmni_abc123' })
    );
    mockGetSession.mockResolvedValue(mockSession);

    const result = await authenticateRequest('org-123');

    expect(result).toEqual({ type: 'session', session: mockSession });
    expect(mockGetOrgByKey).not.toHaveBeenCalled();
  });
});

describe('requireAuth', () => {
  it('should return auth result when authenticated', async () => {
    mockHeaders.mockResolvedValue(_createMockHeaders());
    mockGetSession.mockResolvedValue(mockSession);

    const result = await requireAuth('org-123');

    expect(result).toEqual({ type: 'session', session: mockSession });
  });

  it('should return 401 NextResponse when not authenticated', async () => {
    mockHeaders.mockResolvedValue(_createMockHeaders());
    mockGetSession.mockResolvedValue(null);

    const result = await requireAuth('org-123');

    expect(result).toBeInstanceOf(NextResponse);
    const response = result as NextResponse;
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: 'Unauthorized' });
  });
});

describe('requireSession', () => {
  it('should return session when authenticated', async () => {
    mockHeaders.mockResolvedValue(_createMockHeaders());
    mockGetSession.mockResolvedValue(mockSession);

    const result = await requireSession('org-123');

    expect(result).toEqual({ session: mockSession });
  });

  it('should return 401 when no session', async () => {
    mockHeaders.mockResolvedValue(_createMockHeaders());
    mockGetSession.mockResolvedValue(null);

    const result = await requireSession('org-123');

    expect(result).toBeInstanceOf(NextResponse);
    const response = result as NextResponse;
    expect(response.status).toBe(401);
  });
});
