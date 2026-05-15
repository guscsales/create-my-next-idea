import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs';
import qs from 'qs';
import type {
  OrganizationSortField,
  PaginatedResult
} from '@/packages/factory/organizations/services/organization-service';

type Organization = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  businessDescription: string | null;
  createdAt: string;
  updatedAt: string;
};

const sortDirections = ['asc', 'desc'] as const;

const organizationsParsers = {
  page: parseAsInteger.withDefault(1),
  pageSize: parseAsInteger.withDefault(20),
  sortBy: parseAsStringLiteral([
    'name',
    'slug',
    'createdAt'
  ] as const).withDefault('name'),
  sortDirection: parseAsStringLiteral(sortDirections).withDefault('asc'),
  search: parseAsString.withDefault('')
};

async function fetchOrganizations(params: {
  page: number;
  pageSize: number;
  sortBy: OrganizationSortField;
  sortDirection: 'asc' | 'desc';
  search: string;
}): Promise<PaginatedResult<Organization>> {
  const query = qs.stringify(
    {
      page: params.page,
      pageSize: params.pageSize,
      sortBy: params.sortBy,
      sortDirection: params.sortDirection,
      ...(params.search ? { search: params.search } : {})
    },
    { skipNulls: true }
  );

  const response = await fetch(`/api/organizations?${query}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'admin_orgs_toast_error_fetch');
  }

  return response.json();
}

export function useOrganizations() {
  const [params, setParams] = useQueryStates(organizationsParsers, {
    shallow: false
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['organizations', params],
    queryFn: () => fetchOrganizations(params),
    placeholderData: keepPreviousData
  });

  return {
    organizations: data?.data ?? [],
    pagination: data?.pagination,
    isLoadingOrganizations: isLoading,
    organizationsError: error,
    params,
    setParams
  };
}
