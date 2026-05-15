import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL
  }
}));

let listUsers: typeof import('../user-service').listUsers;
let createUser: typeof import('../user-service').createUser;
let updateUser: typeof import('../user-service').updateUser;
let deleteUser: typeof import('../user-service').deleteUser;
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

beforeAll(async () => {
  const service = await import('../user-service');
  listUsers = service.listUsers;
  createUser = service.createUser;
  updateUser = service.updateUser;
  deleteUser = service.deleteUser;

  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;

  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;

  // Clean up all related tables from previous test runs
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

afterAll(async () => {
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

describe('User Service - listUsers', () => {
  it('should return empty list when no users exist', async () => {
    const result = await listUsers();

    expect(result.data).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0
    });
  });

  it('should list users with pagination', async () => {
    // Create test users
    for (let i = 1; i <= 5; i++) {
      await createUser({
        name: `User ${i.toString().padStart(2, '0')}`,
        email: `user-${i.toString().padStart(2, '0')}@example.com`
      });
    }

    const result = await listUsers({ page: 1, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.total).toBe(5);
    expect(result.pagination.totalPages).toBe(3);
    expect(result.pagination.page).toBe(1);
  });

  it('should support sorting by name descending', async () => {
    const result = await listUsers({
      sortBy: 'name',
      sortDirection: 'desc',
      pageSize: 5
    });

    expect(result.data[0].name).toBe('User 05');
    expect(result.data[4].name).toBe('User 01');
  });

  it('should support search filtering', async () => {
    const result = await listUsers({ search: 'User 03' });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].email).toBe('user-03@example.com');
  });

  it('should support search by email', async () => {
    const result = await listUsers({ search: 'user-03@example.com' });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe('User 03');
  });

  it('should support case-insensitive search', async () => {
    const lowercase = await listUsers({ search: 'user 03' });
    const uppercase = await listUsers({ search: 'USER 03' });
    const mixed = await listUsers({ search: 'uSeR 03' });

    expect(lowercase.data).toHaveLength(1);
    expect(uppercase.data).toHaveLength(1);
    expect(mixed.data).toHaveLength(1);
    expect(lowercase.data[0].email).toBe('user-03@example.com');
  });

  it('should return second page correctly', async () => {
    const result = await listUsers({ page: 2, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.page).toBe(2);
  });
});

describe('User Service - createUser', () => {
  it('should create a user with required fields', async () => {
    const user = await createUser({
      name: 'New User',
      email: 'new-user@example.com'
    });

    expect(user.id).toBeDefined();
    expect(user.name).toBe('New User');
    expect(user.email).toBe('new-user@example.com');
    expect(user.image).toBeNull();
    expect(user.createdAt).toBeDefined();
  });

  it('should create a user with all fields', async () => {
    const user = await createUser({
      name: 'Full User',
      email: 'full-user@example.com',
      image: 'https://example.com/avatar.png'
    });

    expect(user.image).toBe('https://example.com/avatar.png');
  });

  it('should reject duplicate emails', async () => {
    await expect(
      createUser({ name: 'Duplicate', email: 'new-user@example.com' })
    ).rejects.toThrow('email already exists');
  });
});

describe('User Service - updateUser', () => {
  it('should update user name', async () => {
    const user = await createUser({
      name: 'Update Test',
      email: 'update-test@example.com'
    });

    const updated = await updateUser(user.id, {
      name: 'Updated Name'
    });

    expect(updated.name).toBe('Updated Name');
    expect(updated.email).toBe('update-test@example.com');
  });

  it('should update user email', async () => {
    const user = await createUser({
      name: 'Email Test',
      email: 'email-test@example.com'
    });

    const updated = await updateUser(user.id, {
      email: 'email-test-updated@example.com'
    });

    expect(updated.email).toBe('email-test-updated@example.com');
  });

  it('should reject duplicate email on update', async () => {
    await createUser({
      name: 'Existing Email',
      email: 'existing-email@example.com'
    });

    const user = await createUser({
      name: 'Another User',
      email: 'another-user@example.com'
    });

    await expect(
      updateUser(user.id, { email: 'existing-email@example.com' })
    ).rejects.toThrow('email already exists');
  });

  it('should throw when user not found', async () => {
    await expect(
      updateUser('non-existent-id', { name: 'Test' })
    ).rejects.toThrow('User not found');
  });
});

describe('User Service - deleteUser', () => {
  it('should delete a user', async () => {
    const user = await createUser({
      name: 'Delete Test',
      email: 'delete-test@example.com'
    });

    await deleteUser(user.id);

    const result = await listUsers({ search: 'Delete Test' });
    expect(result.data).toHaveLength(0);
  });

  it('should throw when user not found', async () => {
    await expect(deleteUser('non-existent-id')).rejects.toThrow(
      'User not found'
    );
  });
});
