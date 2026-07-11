import {
  SignupIntentRepository,
  type SignupIntentRow,
  type SignupLocale
} from './signup-intent-repository';

export type { SignupIntentRow, SignupLocale } from './signup-intent-repository';

export interface SignupIntent {
  organizationName: string;
  locale: SignupLocale | null;
}

/**
 * Business logic for the signup intent. Wraps the repository so callers never
 * touch Drizzle directly. A signup "intent" carries the organization name the
 * user typed on the signup form so the tenant-creation hook (T11) can name the
 * org after Better Auth mints the account.
 */
export class SignupIntentService {
  constructor(
    private readonly repository: SignupIntentRepository = new SignupIntentRepository()
  ) {}

  async emailExists(email: string): Promise<boolean> {
    return this.repository.emailExists(email);
  }

  async captureIntent(
    email: string,
    organizationName: string,
    locale: SignupLocale | null = null
  ): Promise<void> {
    await this.repository.capture(email, organizationName, locale);
  }

  async consumeIntent(email: string): Promise<SignupIntent | null> {
    const row = await this.repository.consume(email);
    return row ? this._normalize(row) : null;
  }

  private _normalize(row: SignupIntentRow): SignupIntent {
    return {
      organizationName: row.organizationName,
      locale: row.locale === 'en' || row.locale === 'pt' ? row.locale : null
    };
  }
}

/** Shared singleton for route handlers. */
export const signupIntentService = new SignupIntentService();
