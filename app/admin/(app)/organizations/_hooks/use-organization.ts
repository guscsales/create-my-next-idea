import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/packages/plugins/i18n';
import { toast } from '@/packages/ui/core-components/toaster';
import type { UpdateOrganizationFormData } from '../_validators/organization';

interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  [key: string]: unknown;
}

async function fetchOrganization(id: string): Promise<OrganizationRecord> {
  const response = await fetch(`/api/organizations/${id}`);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body?.error ?? 'admin_orgs_toast_error_load');
  }
  return response.json();
}

interface CreateOrganizationPayload {
  name: string;
  slug: string;
  businessDescription?: string;
}

async function postOrganization(data: CreateOrganizationPayload) {
  const response = await fetch('/api/organizations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'admin_orgs_toast_error_create');
  }

  return response.json();
}

async function putOrganization({
  id,
  data
}: {
  id: string;
  data: UpdateOrganizationFormData;
}) {
  const response = await fetch(`/api/organizations/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'admin_orgs_toast_error_update');
  }

  return response.json();
}

async function removeOrganization(id: string) {
  const response = await fetch(`/api/organizations/${id}`, {
    method: 'DELETE'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'admin_orgs_toast_error_delete');
  }
}

export function useOrganization(id?: string | null) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const {
    data: organization,
    isPending: isPendingOrganization,
    error: organizationError
  } = useQuery({
    queryKey: ['organization', id],
    queryFn: () => fetchOrganization(id as string),
    enabled: !!id
  });

  const {
    mutateAsync: createOrganization,
    isPending: isPendingCreatingOrganization,
    error: createOrganizationError
  } = useMutation({
    mutationFn: postOrganization,
    onSuccess: () => {
      toast.success(t('admin_orgs_toast_created'));
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const {
    mutateAsync: updateOrganization,
    isPending: isPendingUpdatingOrganization,
    error: updateOrganizationError
  } = useMutation({
    mutationFn: putOrganization,
    onSuccess: (_, variables) => {
      toast.success(t('admin_orgs_toast_updated'));
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      queryClient.invalidateQueries({
        queryKey: ['organization', variables.id]
      });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const {
    mutateAsync: deleteOrganization,
    isPending: isPendingDeletingOrganization,
    error: deleteOrganizationError
  } = useMutation({
    mutationFn: removeOrganization,
    onSuccess: (_, id) => {
      toast.success(t('admin_orgs_toast_deleted'));
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['organization', id] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  return {
    organization,
    isPendingOrganization,
    organizationError,
    createOrganization,
    isPendingCreatingOrganization,
    createOrganizationError,
    updateOrganization,
    isPendingUpdatingOrganization,
    updateOrganizationError,
    deleteOrganization,
    isPendingDeletingOrganization,
    deleteOrganizationError
  };
}
