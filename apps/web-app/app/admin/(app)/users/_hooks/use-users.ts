import type {
  PaginatedResult,
  UserSortField
} from '@legacy/factory/users/services/user-service';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs';
import { api, edenErrorMessage } from '@/lib/api';

type User = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: string | null;
  active: boolean;
  activeOrganizationId: string | null;
  createdAt: string;
  updatedAt: string;
  organizations: { id: string; name: string }[];
};

const sortDirections = ['asc', 'desc'] as const;

const usersParsers = {
  page: parseAsInteger.withDefault(1),
  pageSize: parseAsInteger.withDefault(20),
  sortBy: parseAsStringLiteral([
    'name',
    'email',
    'createdAt'
  ] as const).withDefault('name'),
  sortDirection: parseAsStringLiteral(sortDirections).withDefault('asc'),
  search: parseAsString.withDefault('')
};

async function fetchUsers(params: {
  page: number;
  pageSize: number;
  sortBy: UserSortField;
  sortDirection: 'asc' | 'desc';
  search: string;
  organizationId?: string;
}): Promise<PaginatedResult<User>> {
  const { data, error } = await api.api.users.get({
    query: {
      page: params.page,
      pageSize: params.pageSize,
      sortBy: params.sortBy,
      sortDirection: params.sortDirection,
      ...(params.search ? { search: params.search } : {}),
      ...(params.organizationId
        ? { organizationId: params.organizationId }
        : {})
    }
  });

  if (error) {
    throw new Error(edenErrorMessage(error, 'Failed to fetch users'));
  }

  return data as unknown as PaginatedResult<User>;
}

interface UseUsersOptions {
  organizationId?: string;
}

export function useUsers(options?: UseUsersOptions) {
  const [params, setParams] = useQueryStates(usersParsers, {
    shallow: false
  });

  const queryParams = {
    ...params,
    organizationId: options?.organizationId
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ['users', queryParams],
    queryFn: () => fetchUsers(queryParams),
    placeholderData: keepPreviousData
  });

  return {
    users: data?.data ?? [],
    pagination: data?.pagination,
    isLoadingUsers: isLoading,
    usersError: error,
    params,
    setParams
  };
}
