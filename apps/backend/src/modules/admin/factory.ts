import { db } from '@repo/db';
import { SetupRepository } from './setup-repository';
import { SetupService } from './setup-service';

let instance: SetupService | undefined;

/**
 * Singleton `SetupService` wired to the shared Drizzle client. Route handlers
 * call this; the singleton preserves the legacy once-true-forever setup cache
 * across requests.
 */
export function getSetupService(): SetupService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-11)
  return (instance ??= new SetupService(new SetupRepository(db)));
}
