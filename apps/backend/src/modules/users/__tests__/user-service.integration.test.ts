import { db, schema } from '@repo/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../../lib/errors';
import { UserRepository } from '../user-repository';
import { UserService } from '../user-service';

/**
 * Integration tests for the Users service + repository against a real database.
 * Ported from `packages/factory/users/services/__tests__/user-service.integration.test.ts`.
 * Duplicate-email and missing-user rules now surface as `ConflictError` /
 * `NotFoundError` (the shared domain errors) instead of bare `Error`s.
 */
const service = new UserService(new UserRepository(db));

async function resetDb() {
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
}

beforeAll(resetDb);
afterAll(resetDb);

describe('UserService - listUsers', () => {
  it('returns an empty list when no users exist', async () => {
    const result = await service.listUsers();

    expect(result.data).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0
    });
  });

  it('lists users with pagination', async () => {
    for (let i = 1; i <= 5; i++) {
      await service.createUser({
        name: `User ${i.toString().padStart(2, '0')}`,
        email: `user-${i.toString().padStart(2, '0')}@example.com`
      });
    }

    const result = await service.listUsers({ page: 1, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.total).toBe(5);
    expect(result.pagination.totalPages).toBe(3);
    expect(result.pagination.page).toBe(1);
  });

  it('supports sorting by name descending', async () => {
    const result = await service.listUsers({
      sortBy: 'name',
      sortDirection: 'desc',
      pageSize: 5
    });

    expect(result.data[0].name).toBe('User 05');
    expect(result.data[4].name).toBe('User 01');
  });

  it('supports search filtering', async () => {
    const result = await service.listUsers({ search: 'User 03' });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].email).toBe('user-03@example.com');
  });

  it('supports search by email', async () => {
    const result = await service.listUsers({ search: 'user-03@example.com' });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe('User 03');
  });

  it('supports case-insensitive search', async () => {
    const lowercase = await service.listUsers({ search: 'user 03' });
    const uppercase = await service.listUsers({ search: 'USER 03' });
    const mixed = await service.listUsers({ search: 'uSeR 03' });

    expect(lowercase.data).toHaveLength(1);
    expect(uppercase.data).toHaveLength(1);
    expect(mixed.data).toHaveLength(1);
    expect(lowercase.data[0].email).toBe('user-03@example.com');
  });

  it('returns the second page correctly', async () => {
    const result = await service.listUsers({ page: 2, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.page).toBe(2);
  });
});

describe('UserService - createUser', () => {
  it('creates a user with required fields', async () => {
    const user = await service.createUser({
      name: 'New User',
      email: 'new-user@example.com'
    });

    expect(user.id).toBeDefined();
    expect(user.name).toBe('New User');
    expect(user.email).toBe('new-user@example.com');
    expect(user.image).toBeNull();
    expect(user.createdAt).toBeDefined();
  });

  it('creates a user with all fields', async () => {
    const user = await service.createUser({
      name: 'Full User',
      email: 'full-user@example.com',
      image: 'https://example.com/avatar.png'
    });

    expect(user.image).toBe('https://example.com/avatar.png');
  });

  it('rejects duplicate emails with a ConflictError', async () => {
    await expect(
      service.createUser({ name: 'Duplicate', email: 'new-user@example.com' })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('UserService - updateUser', () => {
  it('updates the user name', async () => {
    const user = await service.createUser({
      name: 'Update Test',
      email: 'update-test@example.com'
    });

    const updated = await service.updateUser(user.id, { name: 'Updated Name' });

    expect(updated.name).toBe('Updated Name');
    expect(updated.email).toBe('update-test@example.com');
  });

  it('updates the user email', async () => {
    const user = await service.createUser({
      name: 'Email Test',
      email: 'email-test@example.com'
    });

    const updated = await service.updateUser(user.id, {
      email: 'email-test-updated@example.com'
    });

    expect(updated.email).toBe('email-test-updated@example.com');
  });

  it('rejects a duplicate email on update with a ConflictError', async () => {
    await service.createUser({
      name: 'Existing Email',
      email: 'existing-email@example.com'
    });
    const user = await service.createUser({
      name: 'Another User',
      email: 'another-user@example.com'
    });

    await expect(
      service.updateUser(user.id, { email: 'existing-email@example.com' })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('throws NotFoundError when the user does not exist', async () => {
    await expect(
      service.updateUser('non-existent-id', { name: 'Test' })
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('UserService - setActive', () => {
  it('toggles the active flag', async () => {
    const user = await service.createUser({
      name: 'Active Test',
      email: 'active-test@example.com'
    });

    const deactivated = await service.setActive(user.id, false);
    expect(deactivated.active).toBe(false);

    const reactivated = await service.setActive(user.id, true);
    expect(reactivated.active).toBe(true);
  });

  it('throws NotFoundError when the user does not exist', async () => {
    await expect(
      service.setActive('non-existent-id', false)
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('UserService - deleteUser', () => {
  it('deletes a user', async () => {
    const user = await service.createUser({
      name: 'Delete Test',
      email: 'delete-test@example.com'
    });

    await service.deleteUser(user.id);

    const result = await service.listUsers({ search: 'Delete Test' });
    expect(result.data).toHaveLength(0);
  });

  it('throws NotFoundError when the user does not exist', async () => {
    await expect(service.deleteUser('non-existent-id')).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});
