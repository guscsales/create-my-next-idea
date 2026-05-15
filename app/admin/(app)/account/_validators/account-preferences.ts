import { z } from 'zod';
import { LANGUAGE_CODES } from '@/packages/factory/languages';

export const accountPreferencesSchema = z.object({
  locale: z.enum(LANGUAGE_CODES as [string, ...string[]], {
    message: 'admin_account_preferences_locale_invalid'
  })
});

export type AccountPreferencesSchema = z.infer<typeof accountPreferencesSchema>;
