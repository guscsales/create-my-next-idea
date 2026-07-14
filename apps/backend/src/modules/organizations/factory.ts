import { db } from '@repo/db';
import { AutoTenantService } from './auto-tenant-service';
import { OrganizationRepository } from './organization-repository';
import { OrganizationService } from './organization-service';

let repository: OrganizationRepository | undefined;
let organizationService: OrganizationService | undefined;
let autoTenantService: AutoTenantService | undefined;

function _getRepository(): OrganizationRepository {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Task 10)
  return (repository ??= new OrganizationRepository(db));
}

/**
 * Singleton `OrganizationService` wired to the shared Drizzle client. Route
 * handlers call this; admin/billing modules (Tasks 12-13) reuse the same service.
 */
export function getOrganizationService(): OrganizationService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Task 10)
  return (organizationService ??= new OrganizationService(_getRepository()));
}

/**
 * Singleton `AutoTenantService`. Consumed by the Better Auth `databaseHooks` in
 * `../auth/auth.ts` (auto-org creation on signup + activeOrganizationId backfill).
 */
export function getAutoTenantService(): AutoTenantService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Task 10)
  return (autoTenantService ??= new AutoTenantService(_getRepository()));
}
