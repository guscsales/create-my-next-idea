import { z } from 'zod';

export const setupSchema = z.object({
  name: z.string().min(1, 'setup_validation_name_required'),
  email: z.string().email('setup_validation_email_invalid')
});

export type SetupSchema = z.infer<typeof setupSchema>;
