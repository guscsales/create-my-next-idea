'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { normalizeString } from '@/packages/factory/utils';
import { useI18n } from '@/packages/plugins/i18n';
import { Button } from '@/packages/ui/core-components/button';
import {
  FormGroup,
  FormGroupContent,
  FormGroupHeader,
  FormGroupTitle
} from '@/packages/ui/core-components/form-group';
import { Input } from '@/packages/ui/core-components/input';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetForm,
  SheetHeader,
  SheetTitle
} from '@/packages/ui/core-components/sheet';
import { Textarea } from '@/packages/ui/core-components/textarea';
import { useOrganization } from '../_hooks/use-organization';
import {
  type CreateOrganizationFormData,
  createOrganizationSchema
} from '../_validators/organization';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  businessDescription: string | null;
  createdAt: string;
}

interface OrganizationSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function slugify(value: string) {
  return normalizeString(value);
}

export function OrganizationSheet({
  open,
  onOpenChange
}: OrganizationSheetProps) {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const { createOrganization } = useOrganization();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty }
  } = useForm<CreateOrganizationFormData>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: {
      name: '',
      slug: '',
      businessDescription: '',
      ownerName: '',
      ownerEmail: ''
    }
  });

  useEffect(() => {
    if (!open) {
      reset({
        name: '',
        slug: '',
        businessDescription: '',
        ownerName: '',
        ownerEmail: ''
      });
    }
  }, [open, reset]);

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value;
    setValue('slug', slugify(name), { shouldValidate: true });
  }

  function onSubmit(data: CreateOrganizationFormData) {
    startTransition(async () => {
      try {
        const org = await createOrganization({
          name: data.name,
          slug: data.slug,
          businessDescription: data.businessDescription
        });

        if (org?.id) {
          // Create owner user
          const userResponse = await fetch('/api/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: data.ownerName,
              email: data.ownerEmail
            })
          });

          if (userResponse.ok) {
            const newUser = await userResponse.json();

            // Sync user to organization
            await fetch(`/api/users/${newUser.id}/organizations`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                organizationIds: [org.id]
              })
            });
          }
        }

        reset();
        onOpenChange(false);
      } catch {
        // toast is handled by the hook
      }
    });
  }

  function handleClose(value: boolean) {
    if (!value) {
      reset();
    }
    onOpenChange(value);
  }

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent>
        <SheetForm onSubmit={handleSubmit(onSubmit)}>
          <SheetHeader>
            <SheetTitle>{t('admin_orgs_form_create_title')}</SheetTitle>
          </SheetHeader>

          <SheetBody>
            <div className="space-y-5">
              <FormGroup>
                <FormGroupHeader>
                  <FormGroupTitle>
                    {t('admin_orgs_form_section_general')}
                  </FormGroupTitle>
                </FormGroupHeader>

                <FormGroupContent>
                  <Input
                    label={t('admin_orgs_form_label_name')}
                    placeholder={t('admin_orgs_form_placeholder_name')}
                    {...register('name', {
                      onChange: handleNameChange
                    })}
                    error={
                      errors.name?.message ? t(errors.name.message) : undefined
                    }
                  />
                </FormGroupContent>

                <FormGroupContent>
                  <Input
                    label={t('admin_orgs_form_label_slug')}
                    placeholder={t('admin_orgs_form_placeholder_slug')}
                    {...register('slug')}
                    error={
                      errors.slug?.message ? t(errors.slug.message) : undefined
                    }
                    helperText={t('admin_orgs_form_helper_slug')}
                  />
                </FormGroupContent>

                <FormGroupContent>
                  <Textarea
                    label={t('admin_orgs_form_label_business_description')}
                    placeholder={t(
                      'admin_orgs_form_placeholder_business_description'
                    )}
                    {...register('businessDescription')}
                    error={
                      errors.businessDescription?.message
                        ? t(errors.businessDescription.message)
                        : undefined
                    }
                  />
                </FormGroupContent>
              </FormGroup>

              <FormGroup>
                <FormGroupHeader>
                  <FormGroupTitle>
                    {t('admin_orgs_form_section_define_owner')}
                  </FormGroupTitle>
                </FormGroupHeader>

                <FormGroupContent>
                  <Input
                    label={t('admin_orgs_form_label_owner_name')}
                    placeholder={t('admin_orgs_form_placeholder_owner_name')}
                    {...register('ownerName')}
                    error={
                      errors.ownerName?.message
                        ? t(errors.ownerName.message)
                        : undefined
                    }
                  />
                </FormGroupContent>

                <FormGroupContent>
                  <Input
                    label={t('admin_orgs_form_label_owner_email')}
                    placeholder={t('admin_orgs_form_placeholder_owner_email')}
                    type="email"
                    {...register('ownerEmail')}
                    error={
                      errors.ownerEmail?.message
                        ? t(errors.ownerEmail.message)
                        : undefined
                    }
                  />
                </FormGroupContent>
              </FormGroup>
            </div>
          </SheetBody>

          <SheetFooter>
            <Button
              type="submit"
              disabled={isPending || !isDirty}
              className="max-sm:order-1"
            >
              {isPending
                ? t('admin_orgs_form_button_creating')
                : t('admin_orgs_form_button_create')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleClose(false)}
              className="max-sm:order-2"
            >
              {t('admin_common_cancel')}
            </Button>
          </SheetFooter>
        </SheetForm>
      </SheetContent>
    </Sheet>
  );
}
