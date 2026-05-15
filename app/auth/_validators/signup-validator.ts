import { z } from 'zod';
import { cmniConfig } from '@/cmni-config';

const baseSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, 'auth_signup_organization_validation_min'),
  name: z.string().min(1, 'auth_signup_name_validation_required'),
  email: z.string().email('auth_login_email_validation_invalid')
});

const passwordSchema = baseSchema
  .extend({
    password: z.string().min(8, 'auth_signup_password_validation_min'),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'auth_signup_password_mismatch',
    path: ['confirmPassword']
  });

export const signupSchema =
  cmniConfig.loginType === 'emailAndPassword' ? passwordSchema : baseSchema;

export type SignupSchema = z.infer<typeof passwordSchema>;
