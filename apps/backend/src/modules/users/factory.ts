import { db } from '@repo/db';
import { UserRepository } from './user-repository';
import { UserService } from './user-service';

let instance: UserService | undefined;

/**
 * Singleton `UserService` wired to the shared Drizzle client. Route handlers
 * call this; admin/billing modules (Tasks 12-13) reuse the same service.
 */
export function getUserService(): UserService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern reused by Tasks 11-14)
  return (instance ??= new UserService(new UserRepository(db)));
}
