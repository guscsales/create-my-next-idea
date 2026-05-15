'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/packages/ui/core-components/alert-dialog';
import { Button } from '@/packages/ui/core-components/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import { Separator } from '@/packages/ui/core-components/separator';
import { toast } from '@/packages/ui/core-components/toaster';
import { useApiKeyMutation } from '../_hooks/use-api-key-mutation';

interface DangerZoneCardProps {
  orgId: string;
  organizationName?: string;
}

export function DangerZoneCard({
  orgId,
  organizationName
}: DangerZoneCardProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isRegenerateDialogOpen, setIsRegenerateDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { regenerateKey, isPendingRegenerateKey } = useApiKeyMutation(orgId);

  async function handleRegenerate() {
    await regenerateKey();
    setIsRegenerateDialogOpen(false);
    router.refresh();
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        const response = await fetch(`/api/organizations/${orgId}`, {
          method: 'DELETE'
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error ?? 'Failed to delete organization');
        }

        toast.success('Organization deleted successfully');
        queryClient.invalidateQueries({ queryKey: ['organizations'] });
        queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
        router.push('/admin/organizations');
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Failed to delete organization'
        );
      }
    });
  }

  return (
    <>
      <Card className="border-destructive/50 bg-destructive/3">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Generate New API Key</p>
              <p className="text-sm text-muted-foreground">
                This will invalidate the current key and any external services
                using it will stop working immediately.
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setIsRegenerateDialogOpen(true)}
            >
              Generate New API Key
            </Button>
          </div>

          <Separator className="bg-destructive/20" />

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Delete this organization</p>
              <p className="text-sm text-muted-foreground">
                Once deleted, all data will be permanently removed.
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setIsDeleteDialogOpen(true)}
            >
              Delete Organization
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={isRegenerateDialogOpen}
        onOpenChange={setIsRegenerateDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Generate New API Key</AlertDialogTitle>
            <AlertDialogDescription>
              This will invalidate the current key. Any external services using
              the old key will stop working immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleRegenerate}
              disabled={isPendingRegenerateKey}
            >
              {isPendingRegenerateKey ? 'Generating...' : 'Generate New Key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Organization</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{' '}
              <strong>{organizationName}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDelete}
              disabled={isPending}
            >
              {isPending ? 'Deleting...' : 'Delete Organization'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
