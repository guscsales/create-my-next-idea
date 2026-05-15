'use client';

import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { useI18n } from '@/packages/plugins/i18n';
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

interface CancelSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPeriodEnd: Date | null;
}

export function CancelSubscriptionDialog({
  open,
  onOpenChange,
  currentPeriodEnd
}: CancelSubscriptionDialogProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errored, setErrored] = useState(false);

  const accessUntilLabel = currentPeriodEnd
    ? format(currentPeriodEnd, 'MMM d, yyyy')
    : '';

  function handleConfirm() {
    setErrored(false);
    startTransition(async () => {
      const response = await fetch('/api/stripe/cancel', { method: 'POST' });
      if (!response.ok) {
        setErrored(true);
        toast.error(t('admin_toast_subscription_cancel_failed'));
        return;
      }
      toast.success(t('admin_toast_subscription_canceled'));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('admin_billing_cancel_title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {accessUntilLabel
              ? t('admin_billing_cancel_body', { date: accessUntilLabel })
              : t('admin_billing_cancel_body_no_date')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {t('admin_billing_cancel_keep')}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirm}
            handling={isPending}
          >
            {errored
              ? t('admin_billing_cancel_retry')
              : t('admin_billing_cancel_confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
