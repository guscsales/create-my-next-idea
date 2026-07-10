'use client';

import { formatDate } from '@legacy/factory/utils';
import type { ColumnDef } from '@tanstack/react-table';
import { useI18n } from '@/lib/i18n';
import type { Organization } from './organization-sheet';

export function useOrganizationsColumns(): ColumnDef<Organization>[] {
  const { t } = useI18n();

  return [
    {
      accessorKey: 'name',
      header: t('admin_orgs_columns_name'),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.slug}
          </span>
        </div>
      )
    },
    {
      accessorKey: 'slug',
      header: t('admin_orgs_columns_slug'),
      enableSorting: true
    },
    {
      accessorKey: 'createdAt',
      header: t('admin_orgs_columns_created'),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      )
    }
  ];
}
