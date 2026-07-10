'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { SetupSchema } from '../_validators/setup';

async function postSetup(data: SetupSchema) {
  const response = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? 'Setup failed');
  }

  return response.json();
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
