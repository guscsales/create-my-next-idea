// Value import used only in a `typeof` type query below — this is the injected
// Drizzle client's type. Importing the value keeps the client's lazy singleton
// untouched (no connection opens at import time).
import { type db, schema } from '@repo/db';
import { and, eq, sql } from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

export type MetadataRelationType = 'user' | 'organization' | 'global';

/**
 * Data-access layer for user + global metadata. Every Drizzle query lives here
 * so `AccountService` / `GlobalMetadataService` stay library-agnostic. Metadata
 * is stored as one row per key on the shared `metadata` table (keyed by
 * `relationId` + `relationType`), NOT a dedicated per-relation table — values
 * are JSON-encoded on write and JSON-decoded on read. Read/write semantics are
 * preserved verbatim from the legacy
 * `packages/factory/metadata/services/metadata-service.ts` (which the T11
 * Organizations module folded into its own repository for org metadata). The db
 * client is injected so integration tests can pass a real client.
 */
export class MetadataRepository {
  constructor(private readonly db: Database) {}

  /**
   * Reads every metadata row for a relation and rebuilds the bag. Each stored
   * value is `JSON.parse`d; a parse failure falls back to the raw string and a
   * `null` column stays `null` (matching the legacy `getMetadataByRelation`).
   */
  async getByRelation(
    relationId: string,
    relationType: MetadataRelationType
  ): Promise<Record<string, unknown>> {
    const rows = await this.db
      .select({ key: schema.metadata.key, value: schema.metadata.value })
      .from(schema.metadata)
      .where(
        and(
          eq(schema.metadata.relationId, relationId),
          eq(schema.metadata.relationType, relationType)
        )
      );

    const result: Record<string, unknown> = {};
    for (const row of rows) {
      if (row.value === null) {
        result[row.key] = null;
        continue;
      }
      try {
        result[row.key] = JSON.parse(row.value);
      } catch {
        result[row.key] = row.value;
      }
    }

    return result;
  }

  /**
   * Upserts a set of metadata entries. Strings are stored verbatim; other
   * non-null values are `JSON.stringify`d; null/undefined become a `null`
   * column. A conflict on `(key, relationId)` updates the value. Empty entry
   * sets are a no-op (semantics preserved from the legacy `upsertMetadata`).
   */
  async upsert(
    relationId: string,
    relationType: MetadataRelationType,
    entries: Record<string, unknown>
  ): Promise<void> {
    const keys = Object.keys(entries);
    if (keys.length === 0) return;

    const values = keys.map((key) => ({
      key,
      relationId,
      relationType,
      value:
        entries[key] === null || entries[key] === undefined
          ? null
          : typeof entries[key] === 'string'
            ? (entries[key] as string)
            : JSON.stringify(entries[key]),
      updatedAt: new Date()
    }));

    await this.db
      .insert(schema.metadata)
      .values(values)
      .onConflictDoUpdate({
        target: [schema.metadata.key, schema.metadata.relationId],
        set: {
          value: sql`EXCLUDED.value`,
          updatedAt: new Date()
        }
      });
  }
}
