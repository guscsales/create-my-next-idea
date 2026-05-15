import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    INTERNAL_API_KEY: 'test-internal-key-123'
  }
}));

vi.mock('next/headers', () => ({
  headers: vi.fn()
}));

import { headers } from 'next/headers';
import { requireInternalApiKey } from '../internal-api';

describe('requireInternalApiKey', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return null when the correct internal API key is provided', async () => {
    vi.mocked(headers).mockResolvedValue(
      new Headers({ 'internal-api-key': 'test-internal-key-123' }) as never
    );

    const result = await requireInternalApiKey();
    expect(result).toBeNull();
  });

  it('should return 401 when no internal API key is provided', async () => {
    vi.mocked(headers).mockResolvedValue(new Headers() as never);

    const result = await requireInternalApiKey();
    expect(result).toBeInstanceOf(NextResponse);

    const body = await result!.json();
    expect(result!.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('should return 401 when an incorrect internal API key is provided', async () => {
    vi.mocked(headers).mockResolvedValue(
      new Headers({ 'internal-api-key': 'wrong-key' }) as never
    );

    const result = await requireInternalApiKey();
    expect(result).toBeInstanceOf(NextResponse);

    const body = await result!.json();
    expect(result!.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });
});
