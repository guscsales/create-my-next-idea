'use client';

import { useI18n } from '@/packages/plugins/i18n';
import {
  Avatar,
  AvatarFallback,
  AvatarImage
} from '@/packages/ui/core-components/avatar';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';

interface ProfileCardProps {
  name: string;
  email: string;
  avatar: string;
  initials: string;
}

export function ProfileCard({
  name,
  email,
  avatar,
  initials
}: ProfileCardProps) {
  const { t } = useI18n();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin_account_profile_title')}</CardTitle>
        <CardDescription>
          {t('admin_account_profile_description')}
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className="flex items-center gap-4">
          <Avatar size="md">
            <AvatarImage src={avatar} alt={name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{name}</span>
            <span className="text-sm text-muted-foreground">{email}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
