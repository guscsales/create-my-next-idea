import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockListUsers = vi.fn();
const mockCreateUser = vi.fn();

vi.mock('@/packages/factory/users/services/user-service', () => ({
  listUsers: (...args: unknown[]) => mockListUsers(...args),
  createUser: (...args: unknown[]) => mockCreateUser(...args)
}));

vi.mock('@/env', () => ({
  env: {}
}));

const { GET, POST } = await import('../route');

function createRequest(url: string, init?: RequestInit) {
  return new NextRequest(new URL(url, 'http://localhost:2609'), init);
}

describe('GET /api/users', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should list users with default params', async () => {
    const mockResult = {
      data: [{ id: '1', name: 'John' }],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 }
    };
    mockListUsers.mockResolvedValue(mockResult);

    const response = await GET(createRequest('/api/users'));
    const body = await response.json();

    expect(mockListUsers).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      sortBy: 'name',
      sortDirection: 'asc',
      search: undefined
    });
    expect(body).toEqual(mockResult);
  });

  it('should pass query params to listUsers', async () => {
    mockListUsers.mockResolvedValue({ data: [], pagination: {} });

    await GET(
      createRequest(
        '/api/users?page=2&pageSize=10&sortBy=email&sortDirection=desc&search=john'
      )
    );

    expect(mockListUsers).toHaveBeenCalledWith({
      page: 2,
      pageSize: 10,
      sortBy: 'email',
      sortDirection: 'desc',
      search: 'john'
    });
  });
});

describe('POST /api/users', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should create a user and return 201', async () => {
    const newUser = { id: '1', name: 'Jane', email: 'jane@example.com' };
    mockCreateUser.mockResolvedValue(newUser);

    const response = await POST(
      createRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({ name: 'Jane', email: 'jane@example.com' })
      })
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toEqual(newUser);
  });

  it('should return 400 when name is missing', async () => {
    const response = await POST(
      createRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({ email: 'jane@example.com' })
      })
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBeInstanceOf(Array);
    expect(body.error[0]).toHaveProperty('message');
  });

  it('should return 400 when email is missing', async () => {
    const response = await POST(
      createRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({ name: 'Jane' })
      })
    );

    expect(response.status).toBe(400);
  });

  it('should return 409 when email already exists', async () => {
    mockCreateUser.mockRejectedValue(
      new Error('A user with this email already exists')
    );

    const response = await POST(
      createRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({ name: 'Jane', email: 'jane@example.com' })
      })
    );

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error).toContain('email already exists');
  });
});
