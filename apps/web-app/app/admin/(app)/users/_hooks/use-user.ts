import { toast } from '@repo/ui/core-components/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, edenErrorMessage } from '@/lib/api';
import type {
  CreateUserFormData,
  UpdateUserFormData
} from '../_validators/user';

/**
 * Preserves the legacy limit-reached handling: a `{ code: 'limit_reached' }`
 * body maps to the generic upsell toast key, a string error is surfaced
 * verbatim, everything else falls back. Adapted to read the Eden error body
 * (`error.value`) instead of a raw `Response`.
 */
function _extractLimitOrError(
  error: { value?: unknown } | null | undefined,
  fallback: string
): string {
  const body = error?.value as { error?: unknown } | undefined;
  const e = body?.error;
  if (
    e &&
    typeof e === 'object' &&
    (e as { code?: string }).code === 'limit_reached'
  ) {
    return 'admin_toast_limit_reached_generic';
  }
  if (typeof e === 'string') return e;
  return fallback;
}

type Membership = {
  memberId: string;
  role: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
};

type Organization = {
  id: string;
  name: string;
  slug: string;
};

async function postUser(data: Omit<CreateUserFormData, 'organizations'>) {
  const { data: created, error } = await api.api.users.post(data);

  if (error) {
    throw new Error(edenErrorMessage(error, 'Failed to create user'));
  }

  return created;
}

async function putUser({ id, data }: { id: string; data: UpdateUserFormData }) {
  const { data: updated, error } = await api.api.users({ id }).put(data);

  if (error) {
    throw new Error(edenErrorMessage(error, 'Failed to update user'));
  }

  return updated;
}

async function removeUser(id: string) {
  const { error } = await api.api.users({ id }).delete();

  if (error) {
    throw new Error(edenErrorMessage(error, 'Failed to delete user'));
  }
}

async function putUserActive({ id, active }: { id: string; active: boolean }) {
  const { data, error } = await api.api.users({ id }).active.put({ active });

  if (error) {
    throw new Error(
      edenErrorMessage(
        error,
        `Failed to ${active ? 'activate' : 'deactivate'} user`
      )
    );
  }

  return data;
}

async function postResendVerification(id: string) {
  const { data, error } = await api.api
    .users({ id })
    ['resend-verification'].post();

  if (error) {
    throw new Error(
      edenErrorMessage(error, 'Failed to resend verification email')
    );
  }

  return data;
}

async function fetchUserOrganizations(userId: string): Promise<Membership[]> {
  const { data, error } = await api.api
    .users({ id: userId })
    .organizations.get();

  if (error) {
    throw new Error(
      edenErrorMessage(error, 'Failed to fetch user organizations')
    );
  }

  return data as unknown as Membership[];
}

async function fetchAllOrganizations(): Promise<Organization[]> {
  const { data, error } = await api.api.organizations.get({
    query: { all: 'true' }
  });

  if (error) {
    throw new Error(edenErrorMessage(error, 'Failed to fetch organizations'));
  }

  return data as unknown as Organization[];
}

async function putUserOrganizations({
  userId,
  organizationIds
}: {
  userId: string;
  organizationIds: string[];
}): Promise<Membership[]> {
  const { data, error } = await api.api
    .users({ id: userId })
    .organizations.put({ organizationIds });

  if (error) {
    throw new Error(
      _extractLimitOrError(error, 'Failed to update user organizations')
    );
  }

  return data as unknown as Membership[];
}

async function putUserActiveOrganization({
  userId,
  organizationId
}: {
  userId: string;
  organizationId: string | null;
}): Promise<void> {
  const { error } = await api.api
    .users({ id: userId })
    ['active-organization'].put({ organizationId });

  if (error) {
    throw new Error(
      edenErrorMessage(error, 'Failed to update active organization')
    );
  }
}

export function useUser(userId?: string) {
  const queryClient = useQueryClient();

  const {
    mutateAsync: createUser,
    isPending: isPendingCreatingUser,
    error: createUserError
  } = useMutation({
    mutationFn: postUser,
    onSuccess: () => {
      toast.success('User created successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const {
    mutateAsync: updateUser,
    isPending: isPendingUpdatingUser,
    error: updateUserError
  } = useMutation({
    mutationFn: putUser,
    onSuccess: () => {
      toast.success('User updated successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const {
    mutateAsync: deleteUser,
    isPending: isPendingDeletingUser,
    error: deleteUserError
  } = useMutation({
    mutationFn: removeUser,
    onSuccess: () => {
      toast.success('User deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['org-limits'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const { mutateAsync: setUserActive, isPending: isPendingSettingUserActive } =
    useMutation({
      mutationFn: putUserActive,
      onSuccess: (_, variables) => {
        toast.success(
          variables.active
            ? 'User activated successfully'
            : 'User deactivated successfully'
        );
        queryClient.invalidateQueries({ queryKey: ['users'] });
      },
      onError: (error) => {
        toast.error(error.message);
      }
    });

  const {
    mutateAsync: resendVerification,
    isPending: isPendingResendingVerification
  } = useMutation({
    mutationFn: postResendVerification,
    onSuccess: () => {
      toast.success('Verification email sent successfully');
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const { data: userOrganizations, isLoading: isLoadingUserOrganizations } =
    useQuery({
      queryKey: ['user-organizations', userId],
      queryFn: () => fetchUserOrganizations(userId!),
      enabled: !!userId
    });

  const { data: allOrganizations, isLoading: isLoadingAllOrganizations } =
    useQuery({
      queryKey: ['all-organizations'],
      queryFn: fetchAllOrganizations
    });

  const {
    mutateAsync: syncOrganizations,
    isPending: isPendingSyncingOrganizations
  } = useMutation({
    mutationFn: putUserOrganizations,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['user-organizations', userId]
      });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['org-limits'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const {
    mutateAsync: setActiveOrganization,
    isPending: isPendingSettingActiveOrganization,
    error: setActiveOrganizationError
  } = useMutation({
    mutationFn: putUserActiveOrganization,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  return {
    createUser,
    isPendingCreatingUser,
    createUserError,
    updateUser,
    isPendingUpdatingUser,
    updateUserError,
    deleteUser,
    isPendingDeletingUser,
    deleteUserError,
    setUserActive,
    isPendingSettingUserActive,
    resendVerification,
    isPendingResendingVerification,
    userOrganizations: userOrganizations ?? [],
    isLoadingUserOrganizations,
    allOrganizations: allOrganizations ?? [],
    isLoadingAllOrganizations,
    syncOrganizations,
    isPendingSyncingOrganizations,
    setActiveOrganization,
    isPendingSettingActiveOrganization,
    setActiveOrganizationError
  };
}
