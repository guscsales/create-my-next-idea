import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('auth_login_email_validation_invalid'),
  password: z.string().min(8, 'auth_login_password_validation_min').optional()
});

export type LoginSchema = z.infer<typeof loginSchema>;
