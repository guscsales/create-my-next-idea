// LEGACY: superseded by apps/backend/src/modules/metadata (AccountService +
// MetadataRepository) — deleted in T16. Kept in place (copied, not moved)
// because the web-app still imports these helpers via @legacy until the Eden
// client cutover (T15).
import type { UserMetadata } from '@repo/contracts';
import {
  DEFAULT_LANGUAGE_CODE,
  LANGUAGE_CODES,
  type LanguageCode
} from '../../languages';
import { getMetadataByRelation, upsertMetadata } from './metadata-service';

function _isLanguageCode(value: unknown): value is LanguageCode {
  return (
    typeof value === 'string' &&
    (LANGUAGE_CODES as readonly string[]).includes(value)
  );
}

export async function getUserMetadata(userId: string): Promise<UserMetadata> {
  const raw = (await getMetadataByRelation(userId, 'user')) as Record<
    string,
    unknown
  >;

  return {
    locale: _isLanguageCode(raw.locale) ? raw.locale : undefined
  };
}

export async function getUserLocale(
  userId: string
): Promise<LanguageCode | null> {
  const metadata = await getUserMetadata(userId);
  return metadata.locale ?? null;
}

export async function upsertUserLocale(
  userId: string,
  locale: LanguageCode
): Promise<void> {
  if (!_isLanguageCode(locale)) {
    throw new Error(
      `Invalid locale "${locale}". Expected one of: ${LANGUAGE_CODES.join(', ')}.`
    );
  }
  await upsertMetadata(userId, 'user', { locale });
}

export function resolveUserLocale(
  metadata: UserMetadata | null | undefined
): LanguageCode {
  return metadata?.locale ?? DEFAULT_LANGUAGE_CODE;
}
