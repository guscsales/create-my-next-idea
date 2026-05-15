import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().min(1, 'admin_orgs_form_validation_name_required').max(100),
  slug: z
    .string()
    .min(1, 'admin_orgs_form_validation_slug_required')
    .max(100)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'admin_orgs_form_validation_slug_invalid'
    ),
  businessDescription: z
    .string()
    .min(1, 'admin_orgs_form_validation_business_description_required'),
  ownerName: z
    .string()
    .min(1, 'admin_orgs_form_validation_owner_name_required')
    .max(100),
  ownerEmail: z
    .string()
    .min(1, 'admin_orgs_form_validation_owner_email_required')
    .email('admin_orgs_form_validation_owner_email_invalid')
});

export type CreateOrganizationFormData = z.infer<
  typeof createOrganizationSchema
>;

export const updateOrganizationSchema = z.object({
  name: z.string().min(1, 'admin_orgs_form_validation_name_required').max(100),
  slug: z
    .string()
    .min(1, 'admin_orgs_form_validation_slug_required')
    .max(100)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'admin_orgs_form_validation_slug_invalid'
    ),
  businessDescription: z.string().optional()
});

export type UpdateOrganizationFormData = z.infer<
  typeof updateOrganizationSchema
>;
