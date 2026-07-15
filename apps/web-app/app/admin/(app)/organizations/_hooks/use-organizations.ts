import type {
  OrganizationSortField,
  PaginatedResult
} from '@legacy/factory/organizations/services/organization-service';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs';
import { api, edenErrorMessage } from '@/lib/api';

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
  const { data, error } = await api.api.organizations.get({
    query: {
      page: params.page,
      pageSize: params.pageSize,
      sortBy: params.sortBy,
      sortDirection: params.sortDirection,
      ...(params.search ? { search: params.search } : {})
    }
  });

  if (error) {
    throw new Error(edenErrorMessage(error, 'admin_orgs_toast_error_fetch'));
  }

  return data as unknown as PaginatedResult<Organization>;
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
