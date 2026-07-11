import { db } from '@repo/db';
import { signupIntents, users } from '@repo/db/schemas';
import { eq } from 'drizzle-orm';

export type SignupLocale = 'en' | 'pt';

export interface SignupIntentRow {
  organizationName: string;
  locale: string | null;
}

/**
 * Data-access layer for the signup flow. All Drizzle queries the auth module
 * needs live here so the service stays library-agnostic (Task 10 layering).
 */
export class SignupIntentRepository {
  /** Upserts the pending signup intent keyed by email. */
  async capture(
    email: string,
    organizationName: string,
    locale: SignupLocale | null
  ): Promise<void> {
    await db
      .insert(signupIntents)
      .values({ email, organizationName, locale })
      .onConflictDoUpdate({
        target: signupIntents.email,
        set: { organizationName, locale, createdAt: new Date() }
      });
  }

  /** Deletes and returns the pending intent for an email, or null if none. */
  async consume(email: string): Promise<SignupIntentRow | null> {
    const [row] = await db
      .delete(signupIntents)
      .where(eq(signupIntents.email, email))
      .returning({
        organizationName: signupIntents.organizationName,
        locale: signupIntents.locale
      });
    return row ?? null;
  }

  /**
   * Whether a user already exists for this email.
   *
   * NOTE: this reads the `users` table, which the Users module (Task 10) will
   * own. Until `UsersRepository` exists, the auth module keeps this signup
   * guard local; repoint it at `UsersRepository` when T10 lands.
   */
  async emailExists(email: string): Promise<boolean> {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return !!existing;
  }
}
