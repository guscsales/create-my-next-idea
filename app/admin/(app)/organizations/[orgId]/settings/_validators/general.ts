import { z } from 'zod';

export const businessOfferFieldSchema = z.object({
  name: z
    .string()
    .min(1, 'admin_org_settings_general_validation_offer_name_required'),
  description: z
    .string()
    .min(1, 'admin_org_settings_general_validation_offer_description_required'),
  link: z.string().optional().or(z.literal(''))
});

export const generalSettingsSchema = z.object({
  name: z
    .string()
    .min(1, 'admin_org_settings_general_validation_name_required'),
  businessDescription: z
    .string()
    .min(
      1,
      'admin_org_settings_general_validation_business_description_required'
    ),
  businessOffers: z.array(businessOfferFieldSchema)
});

export type GeneralSettingsSchema = z.infer<typeof generalSettingsSchema>;
