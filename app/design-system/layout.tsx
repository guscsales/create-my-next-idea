import { TooltipProvider } from '@repo/ui/core-components/tooltip';
import { fontHeading, fontMono, fontSans } from '@repo/ui/fonts';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Design System · Create My Next Idea',
  description: 'A01–A13 component reference',
  robots: { index: false, follow: false }
};

export default function DesignSystemLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${fontSans.variable} ${fontHeading.variable} ${fontMono.variable} antialiased bg-background text-foreground`}
      >
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
