import { z } from 'zod';

export const signupSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, 'auth_signup_organization_validation_min'),
  name: z.string().min(1, 'auth_signup_name_validation_required'),
  email: z.string().email('auth_login_email_validation_invalid')
});

export type SignupSchema = z.infer<typeof signupSchema>;
