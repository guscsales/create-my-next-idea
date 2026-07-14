import {
  DEFAULT_LANGUAGE_CODE,
  isLanguageCode,
  LANGUAGE_CODES,
  type LanguageCode
} from './languages';
import type { MetadataRepository } from './metadata-repository';

export type { LanguageCode } from './languages';

/** The account metadata surfaced to the client (user-scoped preferences). */
export interface UserMetadata {
  locale?: LanguageCode;
}

/**
 * Business logic for account (user-scoped) metadata. Reads/writes the `user`
 * relation on the shared metadata store via the injected `MetadataRepository`,
 * applying the locale validation rules verbatim from the legacy
 * `user-metadata-service.ts`. Contains NO HTTP/Elysia/auth concerns — the route
 * owns the session check and the locale-cookie side effect.
 */
export class AccountService {
  constructor(private readonly repo: MetadataRepository) {}

  /**
   * Returns the user's metadata bag, discarding any `locale` that is not a
   * supported language code (an unknown/non-string value resolves to
   * `undefined`).
   */
  async getUserMetadata(userId: string): Promise<UserMetadata> {
    const raw = await this.repo.getByRelation(userId, 'user');
    return {
      locale: isLanguageCode(raw.locale) ? raw.locale : undefined
    };
  }

  /** The stored locale, or `null` when none is set. */
  async getUserLocale(userId: string): Promise<LanguageCode | null> {
    const metadata = await this.getUserMetadata(userId);
    return metadata.locale ?? null;
  }

  /** Persists the user's locale preference; rejects unsupported codes. */
  async upsertUserLocale(userId: string, locale: LanguageCode): Promise<void> {
    if (!isLanguageCode(locale)) {
      throw new Error(
        `Invalid locale "${locale}". Expected one of: ${LANGUAGE_CODES.join(', ')}.`
      );
    }
    await this.repo.upsert(userId, 'user', { locale });
  }

  /** Resolves a locale from metadata, falling back to the default. */
  resolveUserLocale(metadata: UserMetadata | null | undefined): LanguageCode {
    return metadata?.locale ?? DEFAULT_LANGUAGE_CODE;
  }
}
