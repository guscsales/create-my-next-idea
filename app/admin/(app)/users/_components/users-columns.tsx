'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { MoreHorizontal, Pencil } from 'lucide-react';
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
import type { User } from './user-sheet';

export function useUsersColumns(options: {
  onEdit: (user: User) => void;
}): ColumnDef<User>[] {
  const { t } = useI18n();

  return [
    {
      accessorKey: 'name',
      header: t('admin_users_columns_name'),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-medium">{row.original.name}</span>
            {row.original.role === 'admin' && (
              <Badge variant="secondary">
                {t('admin_users_columns_badge_admin')}
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      )
    },
    {
      accessorKey: 'emailVerified',
      header: t('admin_users_columns_email_verification_status'),
      enableSorting: false,
      cell: ({ row }) =>
        row.original.emailVerified ? (
          <Badge variant="success">
            {t('admin_users_columns_badge_verified')}
          </Badge>
        ) : (
          <Badge variant="secondary">
            {t('admin_users_columns_badge_not_verified')}
          </Badge>
        )
    },
    {
      accessorKey: 'organizations',
      header: t('admin_users_columns_organizations'),
      enableSorting: false,
      cell: ({ row }) => {
        const orgs = row.original.organizations;

        if (orgs.length === 0) {
          return (
            <span className="text-xs text-muted-foreground">
              {t('admin_users_columns_none')}
            </span>
          );
        }

        return (
          <div className="flex items-center gap-1">
            <Badge variant="secondary">{orgs[0].name}</Badge>
            {orgs.length > 1 && (
              <Badge variant="secondary">+{orgs.length - 1}</Badge>
            )}
          </div>
        );
      }
    },
    {
      accessorKey: 'activeOrganizationId',
      header: t('admin_users_columns_active_organization'),
      enableSorting: false,
      cell: ({ row }) => {
        const { activeOrganizationId, organizations } = row.original;
        const activeOrg = organizations.find(
          (o) => o.id === activeOrganizationId
        );

        if (!activeOrg) {
          return (
            <span className="text-xs text-muted-foreground">
              {t('admin_users_columns_none')}
            </span>
          );
        }

        return <Badge variant="secondary">{activeOrg.name}</Badge>;
      }
    },
    {
      accessorKey: 'active',
      header: t('admin_users_columns_status'),
      enableSorting: false,
      cell: ({ row }) =>
        row.original.active ? (
          <Badge variant="success">
            {t('admin_users_columns_badge_active')}
          </Badge>
        ) : (
          <Badge variant="destructive">
            {t('admin_users_columns_badge_inactive')}
          </Badge>
        )
    },
    {
      accessorKey: 'createdAt',
      header: t('admin_users_columns_created'),
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      )
    },
    {
      accessorKey: 'updatedAt',
      header: t('admin_users_columns_updated'),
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
                {t('admin_common_edit')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )
    }
  ];
}
