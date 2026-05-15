'use client';

import { AlertTriangle } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useI18n } from '@/packages/plugins/i18n';
import {
  Alert,
  AlertDescription,
  AlertTitle
} from '@/packages/ui/core-components/alert';

const VALID_KEYS = ['contents_per_month', 'seats'] as const;
type ValidKey = (typeof VALID_KEYS)[number];

function _isValidKey(value: string | null): value is ValidKey {
  return value !== null && (VALID_KEYS as readonly string[]).includes(value);
}

export function LimitReachedAlert() {
  const params = useSearchParams();
  const limit = params.get('limit');
  const { t } = useI18n();

  if (!_isValidKey(limit)) return null;

  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>{t('admin_billing_limit_alert_title')}</AlertTitle>
      <AlertDescription>
        {t(`admin_billing_limit_alert_description_${limit}`)}
      </AlertDescription>
    </Alert>
  );
}
