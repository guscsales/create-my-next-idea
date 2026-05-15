'use client';

import type { SortingState } from '@tanstack/react-table';
import { useState } from 'react';
import { DataTable } from '@/packages/ui/app-components/data-table';
import { useUsers } from '../_hooks/use-users';
import type { User } from './user-sheet';
import { UserSheet } from './user-sheet';
import { useUsersColumns } from './users-columns';
import { UsersToolbar } from './users-toolbar';

export function UsersDataTable() {
  const { users, pagination, isLoadingUsers, params, setParams } = useUsers();

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isEditSheetOpen, setIsEditSheetOpen] = useState(false);

  const sorting: SortingState = [
    { id: params.sortBy, desc: params.sortDirection === 'desc' }
  ];

  function handleEditUser(user: User) {
    setSelectedUser(user);
    setIsEditSheetOpen(true);
  }

  const columns = useUsersColumns({ onEdit: handleEditUser });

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
      />
    </>
  );
}
