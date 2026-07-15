'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api, edenErrorMessage } from '@/lib/api';
import type { SetupSchema } from '../_validators/setup';

async function postSetup(data: SetupSchema) {
  const { data: result, error } = await api.api.admin.setup.post(data);

  if (error) {
    throw new Error(edenErrorMessage(error, 'Setup failed'));
  }

  return result;
}

export function useSetup() {
  const router = useRouter();

  const {
    mutateAsync: runSetup,
    isPending: isPendingSetup,
    error: setupError
  } = useMutation({
    mutationFn: postSetup,
    onSuccess: () => {
      router.push('/auth/login');
      router.refresh();
    }
  });

  return { runSetup, isPendingSetup, setupError };
}
