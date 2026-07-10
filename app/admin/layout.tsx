import { TooltipProvider } from '@radix-ui/react-tooltip';
import { AppTelemetry } from '@repo/ui/app-components/app-telemetry';
import { Toaster } from '@repo/ui/core-components/toaster';
import { fontHeading, fontMono, fontSans } from '@repo/ui/fonts';
import { QueryProvider } from '@repo/ui/providers/query-provider';
import type { Metadata } from 'next';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { I18nProvider } from '@/packages/plugins/i18n';
import { getI18n } from './_i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: {
      default: t('metadata_admin_root_title'),
      template: t('metadata_admin_root_template')
    },
    description: null,
    icons: {
      icon: '/favicon.png'
    },
    robots: {
      index: false,
      follow: false
    }
  };
}

export default async function AdminLayout({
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
        <NuqsAdapter>
          <I18nProvider
            locale={i18n.locale}
            descriptor={i18n.descriptor}
            dictionary={i18n.dictionary}
            scope="admin"
          >
            <QueryProvider>
              <TooltipProvider>
                {children}
                <Toaster />
              </TooltipProvider>
            </QueryProvider>
          </I18nProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
