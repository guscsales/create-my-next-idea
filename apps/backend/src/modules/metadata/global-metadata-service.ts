import type { MetadataRepository } from './metadata-repository';

/**
 * Business logic for global (app-wide) metadata. Reads/writes the singleton
 * `global` relation on the shared metadata store via the injected
 * `MetadataRepository`. A 1:1 port of the legacy `getDefaultGlobalMetadata` /
 * `upsertGlobalMetadata` helpers. Contains NO HTTP/Elysia/auth concerns.
 */
export class GlobalMetadataService {
  constructor(private readonly repo: MetadataRepository) {}

  /** The global metadata bag (empty object when nothing is stored). */
  getDefaultGlobalMetadata(): Promise<Record<string, unknown>> {
    return this.repo.getByRelation('global', 'global');
  }

  /** Upserts global metadata entries. */
  async upsertGlobalMetadata(
    entries: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    await this.repo.upsert('global', 'global', entries);
    return this.repo.getByRelation('global', 'global');
  }
}
