import { toast } from '@repo/ui/core-components/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, edenErrorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { UpdateOrganizationFormData } from '../_validators/organization';

interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  [key: string]: unknown;
}

async function fetchOrganization(id: string): Promise<OrganizationRecord> {
  const { data, error } = await api.api.organizations({ id }).get();
  if (error) {
    throw new Error(edenErrorMessage(error, 'admin_orgs_toast_error_load'));
  }
  return data as unknown as OrganizationRecord;
}

interface CreateOrganizationPayload {
  name: string;
  slug: string;
  businessDescription?: string;
}

async function postOrganization(data: CreateOrganizationPayload) {
  const { data: created, error } = await api.api.organizations.post(data);

  if (error) {
    throw new Error(edenErrorMessage(error, 'admin_orgs_toast_error_create'));
  }

  return created;
}

async function putOrganization({
  id,
  data
}: {
  id: string;
  data: UpdateOrganizationFormData;
}) {
  const { data: updated, error } = await api.api
    .organizations({ id })
    .put(data);

  if (error) {
    throw new Error(edenErrorMessage(error, 'admin_orgs_toast_error_update'));
  }

  return updated;
}

async function removeOrganization(id: string) {
  const { error } = await api.api.organizations({ id }).delete();

  if (error) {
    throw new Error(edenErrorMessage(error, 'admin_orgs_toast_error_delete'));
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
