'use client';

import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { useI18n } from '@/packages/plugins/i18n';
import { FormGroupContent } from '@/packages/ui/core-components/form-group';
import { InputMultiSelect } from '@/packages/ui/core-components/input-multi-select';

interface OrganizationMultiSelectProps {
  name: string;
  // biome-ignore lint/suspicious/noExplicitAny: any control allowed
  control: Control<any>;
  organizations: { id: string; name: string }[];
  loading?: boolean;
  error?: string;
  label?: ReactNode;
}

export function OrganizationsMultiSelect({
  name,
  control,
  organizations,
  loading,
  error,
  label
}: OrganizationMultiSelectProps) {
  const { t } = useI18n();
  const options = organizations.map((org) => ({
    label: org.name,
    value: org.id
  }));

  return (
    <FormGroupContent>
      <InputMultiSelect
        name={name}
        control={control}
        options={options}
        label={label ?? t('admin_orgs_form_label_organizations')}
        loading={loading}
        placeholder={t('admin_orgs_form_placeholder_organizations')}
        error={error}
      />
    </FormGroupContent>
  );
}
