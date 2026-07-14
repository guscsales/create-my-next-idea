import { db } from '@repo/db';
import { AccountService } from './account-service';
import { GlobalMetadataService } from './global-metadata-service';
import { MetadataRepository } from './metadata-repository';

let repository: MetadataRepository | undefined;
let accountService: AccountService | undefined;
let globalMetadataService: GlobalMetadataService | undefined;

function _getRepository(): MetadataRepository {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-11)
  return (repository ??= new MetadataRepository(db));
}

/**
 * Singleton `AccountService` (user-scoped metadata) wired to the shared Drizzle
 * client. Shares the one `MetadataRepository` with the global-metadata service.
 */
export function getAccountService(): AccountService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-11)
  return (accountService ??= new AccountService(_getRepository()));
}

/** Singleton `GlobalMetadataService` (app-wide metadata). */
export function getGlobalMetadataService(): GlobalMetadataService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-11)
  return (globalMetadataService ??= new GlobalMetadataService(
    _getRepository()
  ));
}
