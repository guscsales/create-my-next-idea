// LEGACY: the organization metadata logic here is superseded by
// apps/backend/src/modules/organizations (T11); the user-metadata logic will be
// superseded in T12. Kept in place (copied, not moved) because the web-app still
// imports these helpers via @legacy until the Eden client cutover (T15) and
// legacy deletion (T16).
import { encrypt } from '@legacy/factory/encryption';
import { db, schema } from '@repo/db';
import { createLoggerClient } from '@repo/logger';
import { and, eq, sql } from 'drizzle-orm';

const logger = createLoggerClient('MetadataService');

export type MetadataRelationType = 'user' | 'organization' | 'global';

export async function getMetadataByRelation(
  relationId: string,
  relationType: MetadataRelationType
): Promise<Record<string, any>> {
  const rows = await db
    .select({ key: schema.metadata.key, value: schema.metadata.value })
    .from(schema.metadata)
    .where(
      and(
        eq(schema.metadata.relationId, relationId),
        eq(schema.metadata.relationType, relationType)
      )
    );

  const result: Record<string, any> = {};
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

export async function upsertMetadata(
  relationId: string,
  relationType: MetadataRelationType,
  entries: Record<string, any>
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
          ? entries[key]
          : JSON.stringify(entries[key]),
    updatedAt: new Date()
  }));

  await db
    .insert(schema.metadata)
    .values(values)
    .onConflictDoUpdate({
      target: [schema.metadata.key, schema.metadata.relationId],
      set: {
        value: sql`EXCLUDED.value`,
        updatedAt: new Date()
      }
    });

  logger.info(
    `Upserted metadata for relationId: ${relationId}, relationType: ${relationType}, entries: ${JSON.stringify(entries)}`
  );
}

export async function upsertGlobalMetadata(
  entries: Record<string, any>
): Promise<void> {
  await upsertMetadata('global', 'global', entries);
}

export async function getDefaultGlobalMetadata(): Promise<Record<string, any>> {
  return getMetadataByRelation('global', 'global');
}

export async function upsertEncryptedMetadata(
  relationId: string,
  relationType: MetadataRelationType,
  entries: Record<string, any>
): Promise<void> {
  const encryptedEntries: Record<string, any> = {};

  for (const [key, value] of Object.entries(entries)) {
    if (value === null || value === undefined) {
      encryptedEntries[key] = value;
    } else {
      const serialized =
        typeof value === 'string' ? value : JSON.stringify(value);
      encryptedEntries[key] = encrypt(serialized);
    }
  }

  await upsertMetadata(relationId, relationType, encryptedEntries);
}
