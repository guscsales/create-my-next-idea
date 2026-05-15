'use client';

import type { SortingState } from '@tanstack/react-table';
import { useState } from 'react';
import type { User } from '@/app/admin/(app)/users/_components/user-sheet';
import { UserSheet } from '@/app/admin/(app)/users/_components/user-sheet';
import { UsersToolbar } from '@/app/admin/(app)/users/_components/users-toolbar';
import { useUsers } from '@/app/admin/(app)/users/_hooks/use-users';
import { DataTable } from '@/packages/ui/app-components/data-table';
import { useOrgUsersColumns } from './org-users-columns';

interface OrgUsersDataTableProps {
  orgId: string;
}

export function OrgUsersDataTable({ orgId }: OrgUsersDataTableProps) {
  const { users, pagination, isLoadingUsers, params, setParams } = useUsers({
    organizationId: orgId
  });

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);

  const sorting: SortingState = [
    { id: params.sortBy, desc: params.sortDirection === 'desc' }
  ];

  function handleEditUser(user: User) {
    setSelectedUser(user);
    setIsEditSheetOpen(true);
  }

  const columns = useOrgUsersColumns({ onEdit: handleEditUser });

  function handleSortingChange(
    updater: SortingState | ((old: SortingState) => SortingState)
  ) {
    const next = typeof updater === 'function' ? updater(sorting) : updater;
    if (next.length > 0) {
      setParams({
        sortBy: next[0].id as typeof params.sortBy,
        sortDirection: next[0].desc ? 'desc' : 'asc',
        page: 1
      });
    }
  }

  function handlePageChange(page: number) {
    setParams({ page });
  }

  function handleSearchChange(value: string) {
    setParams({ search: value, page: 1 });
  }

  function handleRowClick(user: User) {
    handleEditUser(user);
  }

  function handleEditSheetChange(open: boolean) {
    setIsEditSheetOpen(open);
    if (!open) {
      setSelectedUser(null);
    }
  }

  return (
    <>
      <DataTable
        columns={columns}
        data={users}
        pagination={pagination}
        sorting={sorting}
        onSortingChange={handleSortingChange}
        onPageChange={handlePageChange}
        onRowClick={handleRowClick}
        isLoading={isLoadingUsers}
        toolbar={
          <UsersToolbar
            search={params.search}
            onSearchChange={handleSearchChange}
          />
        }
      />
      <UserSheet
        open={isEditSheetOpen}
        onOpenChange={handleEditSheetChange}
        user={selectedUser}
        orgId={orgId}
      />
    </>
  );
}
