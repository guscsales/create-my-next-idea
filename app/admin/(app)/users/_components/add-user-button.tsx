'use client';

import { PlusIcon } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useLimitGuard } from '@/app/admin/_hooks/use-limit-guard';
import { useI18n } from '@/packages/plugins/i18n';
import { Button } from '@/packages/ui/core-components/button';
import { UserSheet } from './user-sheet';

export function AddUserButton() {
  const [open, setOpen] = useState(false);
  const params = useParams<{ orgId?: string }>();
  const orgId = params.orgId;
  const { t } = useI18n();
  const guard = useLimitGuard(orgId, 'seats');

  return (
    <>
      <Button
        size="sm"
        onClick={async () => {
          if (await guard.check()) return;
          setOpen(true);
        }}
        mobileChildren={<PlusIcon />}
      >
        {t('admin_users_add_button')}
      </Button>
      <UserSheet open={open} onOpenChange={setOpen} orgId={orgId} />
    </>
  );
}
