import { z } from 'zod';

export const createUserSchema = z
  .object({
    name: z
      .string()
      .min(1, 'admin_users_form_validation_name_required')
      .max(100),
    email: z
      .string()
      .min(1, 'admin_users_form_validation_email_required')
      .email('admin_users_form_validation_email_invalid'),
    role: z.enum(['admin', 'user']).optional(),
    organizationIds: z.array(z.string()).default([]).optional(),
    activeOrganizationId: z.string().nullable().optional()
  })
  .superRefine((data, ctx) => {
    if (
      data.activeOrganizationId &&
      !(data.organizationIds ?? []).includes(data.activeOrganizationId)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'admin_users_form_validation_active_organization_removed',
        path: ['activeOrganizationId']
      });
    }
  });

export type CreateUserFormData = z.infer<typeof createUserSchema>;

export const updateUserSchema = createUserSchema;

export type UpdateUserFormData = z.infer<typeof updateUserSchema>;
