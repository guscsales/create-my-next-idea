'use client';

import { AlertCircleIcon } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/packages/ui/core-components/alert-dialog';
import { Button } from '@/packages/ui/core-components/button';
import { Section, SubSection } from '../_components/section';

export function A19AlertDialog() {
  return (
    <Section
      artboard="A19"
      tier="Overlay"
      title="Alert Dialog"
      description="alert-dialog.tsx · destructive confirmation · single CTA. Click the trigger to open — interactive, no defaultOpen."
    >
      <SubSection
        label="Destructive"
        caption="icon ornament · title · description · cancel + destructive CTA"
      >
        <div
          className="flex justify-center px-8 py-12"
          data-a19-cell="default/light"
        >
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive-light" size="sm">
                Disconnect domain
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <div className="flex items-start gap-3.5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-base bg-btn-destructive-light-bg">
                    <AlertCircleIcon className="size-[1.125rem] text-destructive" />
                  </div>
                  <div className="flex grow flex-col gap-1.5">
                    <AlertDialogTitle>Disconnect domain?</AlertDialogTitle>
                    <AlertDialogDescription>
                      example.com will stop serving traffic immediately. DNS
                      changes can take up to 24 hours to propagate.
                    </AlertDialogDescription>
                  </div>
                </div>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel className="px-3.5 font-medium">
                  Keep connected
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  size="md"
                  className="px-3.5 font-medium"
                >
                  Yes, disconnect
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </SubSection>
    </Section>
  );
}
