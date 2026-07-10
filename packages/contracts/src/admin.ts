import { z } from 'zod';

export const onboardBodySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8).optional()
});

export type OnboardBody = z.infer<typeof onboardBodySchema>;
