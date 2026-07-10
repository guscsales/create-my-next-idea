import { LANGUAGE_CODES } from '@legacy/factory/languages';
import { z } from 'zod';

export const accountPreferencesSchema = z.object({
  locale: z.enum(LANGUAGE_CODES as [string, ...string[]], {
    message: 'admin_account_preferences_locale_invalid'
  })
});

export type AccountPreferencesSchema = z.infer<typeof accountPreferencesSchema>;
