import { db } from '@repo/db';
import { signupIntents } from '@repo/db/schemas';
import { eq } from 'drizzle-orm';

export type SignupLocale = 'en' | 'pt';

export interface SignupIntent {
  organizationName: string;
  locale: SignupLocale | null;
}

export async function captureSignupIntent(
  email: string,
  organizationName: string,
  locale: SignupLocale | null = null
): Promise<void> {
  await db
    .insert(signupIntents)
    .values({ email, organizationName, locale })
    .onConflictDoUpdate({
      target: signupIntents.email,
      set: { organizationName, locale, createdAt: new Date() }
    });
}

export async function consumeSignupIntent(
  email: string
): Promise<SignupIntent | null> {
  const [row] = await db
    .delete(signupIntents)
    .where(eq(signupIntents.email, email))
    .returning({
      organizationName: signupIntents.organizationName,
      locale: signupIntents.locale
    });
  if (!row) return null;
  return {
    organizationName: row.organizationName,
    locale: row.locale === 'en' || row.locale === 'pt' ? row.locale : null
  };
}
