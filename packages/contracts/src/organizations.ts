import { z } from 'zod';

export type OrganizationSortField = 'name' | 'slug' | 'createdAt';

export const businessOfferSchema = z.object({
  name: z.string().min(1, 'Offer name is required'),
  description: z.string().min(1, 'Offer description is required'),
  link: z.string().optional().or(z.literal(''))
});

export type BusinessOfferInput = z.infer<typeof businessOfferSchema>;

export const createOrganizationBodySchema = z.object({
  name: z.string().min(1).max(100),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  logo: z.string().url().optional(),
  businessDescription: z.string().optional(),
  businessOffers: z.array(businessOfferSchema).optional()
});

export const contactBodySchema = z.object({
  fullName: z.string().min(1, 'Full name is required').max(200),
  phoneNumber: z.string().min(1, 'Phone number is required').max(50),
  email: z.string().email('Please enter a valid email address'),
  subject: z.string().min(1, 'Subject is required').max(200),
  message: z.string().min(1, 'Message is required').max(5000)
});

export type ContactBody = z.infer<typeof contactBodySchema>;

export const updateOrganizationBodySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  logo: z.string().url().nullish(),
  businessDescription: z.string().nullish(),
  businessOffers: z.array(businessOfferSchema).optional()
});
