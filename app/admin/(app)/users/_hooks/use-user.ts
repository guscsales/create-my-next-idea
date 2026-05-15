import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/packages/ui/core-components/toaster';
import type {
  CreateUserFormData,
  UpdateUserFormData
} from '../_validators/user';

async function _extractLimitOrError(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const body = await response.json();
    if (
      body?.error &&
      typeof body.error === 'object' &&
      body.error.code === 'limit_reached'
    ) {
      return 'admin_toast_limit_reached_generic';
    }
    if (typeof body?.error === 'string') return body.error;
  } catch {
    // empty body
  }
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
  const response = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to create user');
  }

  return response.json();
}

async function putUser({ id, data }: { id: string; data: UpdateUserFormData }) {
  const response = await fetch(`/api/users/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to update user');
  }

  return response.json();
}

async function removeUser(id: string) {
  const response = await fetch(`/api/users/${id}`, {
    method: 'DELETE'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to delete user');
  }
}

async function putUserActive({ id, active }: { id: string; active: boolean }) {
  const response = await fetch(`/api/users/${id}/active`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(
      error.error ?? `Failed to ${active ? 'activate' : 'deactivate'} user`
    );
  }

  return response.json();
}

async function postResendVerification(id: string) {
  const response = await fetch(`/api/users/${id}/resend-verification`, {
    method: 'POST'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to resend verification email');
  }

  return response.json();
}

async function fetchUserOrganizations(userId: string): Promise<Membership[]> {
  const response = await fetch(`/api/users/${userId}/organizations`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to fetch user organizations');
  }

  return response.json();
}

async function fetchAllOrganizations(): Promise<Organization[]> {
  const response = await fetch('/api/organizations?all=true');

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to fetch organizations');
  }

  return response.json();
}

async function putUserOrganizations({
  userId,
  organizationIds
}: {
  userId: string;
  organizationIds: string[];
}): Promise<Membership[]> {
  const response = await fetch(`/api/users/${userId}/organizations`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organizationIds })
  });

  if (!response.ok) {
    throw new Error(
      await _extractLimitOrError(
        response,
        'Failed to update user organizations'
      )
    );
  }

  return response.json();
}

async function putUserActiveOrganization({
  userId,
  organizationId
}: {
  userId: string;
  organizationId: string | null;
}): Promise<void> {
  const response = await fetch(`/api/users/${userId}/active-organization`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organizationId })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Failed to update active organization');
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
