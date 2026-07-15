import { z } from 'zod';

export type UserSortField = 'name' | 'email' | 'createdAt';

export const createUserBodySchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  image: z.string().url().optional()
});

export const updateUserBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  image: z.string().url().nullish(),
  role: z.enum(['admin', 'user']).optional()
});

export const setUserActiveBodySchema = z.object({
  active: z.boolean()
});

export const syncUserOrganizationsBodySchema = z.object({
  organizationIds: z.array(z.string())
});

export const setUserActiveOrganizationBodySchema = z.object({
  organizationId: z.string().min(1).nullable()
});
