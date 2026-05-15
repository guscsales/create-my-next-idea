'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Pencil } from 'lucide-react';
import type { User } from '@/app/admin/(app)/users/_components/user-sheet';
import { formatDate } from '@/packages/factory/utils';
import { useI18n } from '@/packages/plugins/i18n';
import { Badge } from '@/packages/ui/core-components/badge';
import { Button } from '@/packages/ui/core-components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/packages/ui/core-components/dropdown-menu';

export function useOrgUsersColumns(options: {
  onEdit: (user: User) => void;
}): ColumnDef<User>[] {
  const { t } = useI18n();

  return [
    {
      accessorKey: 'name',
      header: t('admin_org_users_columns_name'),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      )
    },
    {
      accessorKey: 'email',
      header: t('admin_org_users_columns_email'),
      enableSorting: true
    },
    {
      accessorKey: 'emailVerified',
      header: t('admin_org_users_columns_email_status'),
      enableSorting: false,
      cell: ({ row }) =>
        row.original.emailVerified ? (
          <Badge variant="success">
            {t('admin_org_users_columns_badge_verified')}
          </Badge>
        ) : (
          <Badge variant="secondary">
            {t('admin_org_users_columns_badge_not_verified')}
          </Badge>
        )
    },
    {
      accessorKey: 'active',
      header: t('admin_org_users_columns_status'),
      enableSorting: false,
      cell: ({ row }) =>
        row.original.active ? (
          <Badge variant="success">
            {t('admin_org_users_columns_badge_active')}
          </Badge>
        ) : (
          <Badge variant="destructive">
            {t('admin_org_users_columns_badge_inactive')}
          </Badge>
        )
    },
    {
      accessorKey: 'createdAt',
      header: t('admin_org_users_columns_created'),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      )
    },
    {
      accessorKey: 'updatedAt',
      header: t('admin_org_users_columns_updated'),
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatDate(row.original.updatedAt, 'dateTime')}
        </span>
      )
    },
    {
      id: 'actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  options.onEdit(row.original);
                }}
              >
                <Pencil />
                {t('admin_org_users_actions_edit')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )
    }
  ];
}
