import type { Metadata } from 'next';
import type React from 'react';
import { getI18n } from '@/app/admin/_i18n/server';
import { I18nProvider } from '@/packages/plugins/i18n';
import { AppTelemetry } from '@/packages/ui/app-components/app-telemetry';
import { Toaster } from '@/packages/ui/core-components/toaster';
import { fontHeading, fontMono, fontSans } from '@/packages/ui/fonts';
import { QueryProvider } from '@/packages/ui/providers/query-provider';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: {
      default: t('metadata_auth_root_title'),
      template: t('metadata_auth_root_template')
    },
    icons: {
      icon: '/favicon.png'
    }
  };
}

export default async function AuthLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const i18n = await getI18n();

  return (
    <html lang={i18n.descriptor.htmlLang}>
      <head>
        <AppTelemetry />
      </head>
      <body
        className={`${fontSans.variable} ${fontHeading.variable} ${fontMono.variable} antialiased`}
      >
        <I18nProvider
          locale={i18n.locale}
          descriptor={i18n.descriptor}
          dictionary={i18n.dictionary}
          scope="admin"
        >
          <QueryProvider>
            <div className="flex min-h-screen flex-col items-center justify-center px-4">
              <h1 className="mb-8 text-2xl font-bold">Create My Next Idea</h1>
              <div className="w-full">{children}</div>
            </div>
            <Toaster />
          </QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
