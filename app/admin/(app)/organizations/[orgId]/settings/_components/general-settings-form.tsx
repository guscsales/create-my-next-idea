'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { PlusIcon, Trash2 } from 'lucide-react';
import { useTransition } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import type { OrganizationMetadata } from '@/packages/factory/metadata/models/organization-metadata';
import type { BusinessOffer } from '@/packages/plugins/database/primary/schemas/organizations';
import { useI18n } from '@/packages/plugins/i18n';
import { Button } from '@/packages/ui/core-components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import {
  FormGroup,
  FormGroupContent
} from '@/packages/ui/core-components/form-group';
import { Input } from '@/packages/ui/core-components/input';
import { Textarea } from '@/packages/ui/core-components/textarea';
import { useOrganizationMutation } from '../_hooks/use-organization-mutation';
import {
  type GeneralSettingsSchema,
  generalSettingsSchema
} from '../_validators/general';

interface GeneralSettingsFormProps {
  orgId: string;
  initialOrganization: {
    name: string;
    businessDescription: string | null;
    businessOffers?: BusinessOffer[] | null;
  } | null;
  initialMetadata: OrganizationMetadata;
}

export function GeneralSettingsForm({
  orgId,
  initialOrganization,
  initialMetadata
}: GeneralSettingsFormProps) {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const { updateOrganization } = useOrganizationMutation(orgId);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty }
  } = useForm<GeneralSettingsSchema>({
    resolver: zodResolver(generalSettingsSchema),
    defaultValues: {
      name: initialOrganization?.name ?? '',
      businessDescription: initialOrganization?.businessDescription ?? '',
      businessOffers: initialOrganization?.businessOffers ?? []
    }
  });

  const {
    fields: offerFields,
    append: appendOffer,
    remove: removeOffer
  } = useFieldArray({ control, name: 'businessOffers' });

  function onSubmit(data: GeneralSettingsSchema) {
    startTransition(async () => {
      try {
        await updateOrganization({
          name: data.name,
          businessDescription: data.businessDescription || undefined,
          businessOffers: data.businessOffers
        });
        reset(data);
      } catch {
        // toasts are handled by the hooks
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle>{t('admin_org_settings_general_title')}</CardTitle>
          <CardDescription>
            {t('admin_org_settings_general_description')}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FormGroup>
            <FormGroupContent>
              <Input
                label={t('admin_org_settings_general_name_label')}
                {...register('name')}
                error={
                  errors.name?.message ? t(errors.name.message) : undefined
                }
              />
            </FormGroupContent>

            <FormGroupContent>
              <Textarea
                label={t(
                  'admin_org_settings_general_business_description_label'
                )}
                placeholder={t(
                  'admin_org_settings_general_business_description_placeholder'
                )}
                {...register('businessDescription')}
                error={
                  errors.businessDescription?.message
                    ? t(errors.businessDescription.message)
                    : undefined
                }
              />
            </FormGroupContent>

            <FormGroupContent>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      {t('admin_org_settings_general_business_offers_title')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        'admin_org_settings_general_business_offers_description'
                      )}
                    </p>
                  </div>
                </div>

                {offerFields.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    {t('admin_org_settings_general_business_offers_empty')}
                  </p>
                ) : (
                  <div className="flex flex-col gap-4">
                    {offerFields.map((field, index) => (
                      <div
                        key={field.id}
                        className="flex flex-col gap-2 rounded-md border border-border bg-muted/30 p-3"
                      >
                        <div className="flex items-end gap-2">
                          <div className="flex-1 space-y-1">
                            <Input
                              label={t(
                                'admin_org_settings_general_offer_name_label'
                              )}
                              placeholder={t(
                                'admin_org_settings_general_offer_name_placeholder'
                              )}
                              {...register(`businessOffers.${index}.name`)}
                              error={
                                errors.businessOffers?.[index]?.name?.message
                                  ? t(
                                      errors.businessOffers[index]!.name!
                                        .message as string
                                    )
                                  : undefined
                              }
                            />
                          </div>
                          <Button
                            type="button"
                            variant="destructive-light"
                            size="icon-md"
                            onClick={() => removeOffer(index)}
                            aria-label={t(
                              'admin_org_settings_general_offer_remove_aria',
                              { index: index + 1 }
                            )}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                        <Textarea
                          label={t(
                            'admin_org_settings_general_offer_description_label'
                          )}
                          placeholder={t(
                            'admin_org_settings_general_offer_description_placeholder'
                          )}
                          {...register(`businessOffers.${index}.description`)}
                          error={
                            errors.businessOffers?.[index]?.description?.message
                              ? t(
                                  errors.businessOffers[index]!.description!
                                    .message as string
                                )
                              : undefined
                          }
                        />
                        <Input
                          label={t(
                            'admin_org_settings_general_offer_link_label'
                          )}
                          placeholder={t(
                            'admin_org_settings_general_offer_link_placeholder'
                          )}
                          {...register(`businessOffers.${index}.link`)}
                          error={
                            errors.businessOffers?.[index]?.link?.message
                              ? t(
                                  errors.businessOffers[index]!.link!
                                    .message as string
                                )
                              : undefined
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start cursor-pointer hover:bg-muted"
                  onClick={() => appendOffer({ name: '', description: '' })}
                >
                  <PlusIcon className="size-4" />
                  {t('admin_org_settings_general_offer_add')}
                </Button>
              </div>
            </FormGroupContent>
          </FormGroup>
        </CardContent>

        <CardFooter className="justify-end">
          <Button type="submit" handling={isPending} disabled={!isDirty}>
            {t('admin_common_save')}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
