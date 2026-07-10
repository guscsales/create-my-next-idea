'use client';

import { Button } from '@repo/ui/core-components/button';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '@/packages/plugins/i18n';
import { OrganizationSheet } from './organization-sheet';

export function AddOrganizationButton() {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        mobileChildren={<PlusIcon />}
      >
        {t('admin_orgs_add_button')}
      </Button>
      <OrganizationSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
