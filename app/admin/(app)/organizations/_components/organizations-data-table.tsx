'use client';

import type { SortingState } from '@tanstack/react-table';
import { useCallback } from 'react';
import { DataTable } from '@/packages/ui/app-components/data-table';
import { useOrganizations } from '../_hooks/use-organizations';
import type { Organization } from './organization-sheet';
import { useOrganizationsColumns } from './organizations-columns';
import { OrganizationsToolbar } from './organizations-toolbar';

export function OrganizationsDataTable() {
  const {
    organizations,
    pagination,
    isLoadingOrganizations,
    params,
    setParams
  } = useOrganizations();

  const sorting: SortingState = [
    { id: params.sortBy, desc: params.sortDirection === 'desc' }
  ];

  const columns = useOrganizationsColumns();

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

  const getRowLink = useCallback(
    (organization: Organization) => `/admin/organizations/${organization.id}`,
    []
  );

  return (
    <DataTable
      columns={columns}
      data={organizations}
      pagination={pagination}
      sorting={sorting}
      onSortingChange={handleSortingChange}
      onPageChange={handlePageChange}
      rowLink={getRowLink}
      isLoading={isLoadingOrganizations}
      toolbar={
        <OrganizationsToolbar
          search={params.search}
          onSearchChange={handleSearchChange}
        />
      }
    />
  );
}
