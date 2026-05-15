'use client';

import { AlertTriangleIcon } from 'lucide-react';
import { Button } from '@/packages/ui/core-components/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/packages/ui/core-components/dialog';
import { Input } from '@/packages/ui/core-components/input';
import { Section, SubSection } from '../_components/section';

export function A17Dialog() {
  return (
    <Section
      artboard="A17"
      tier="Overlay"
      title="Dialog"
      description="dialog.tsx · centered · max-w-md · destructive composition. Click a trigger to open — interactive, no defaultOpen."
    >
      <SubSection
        label="Default"
        caption="trigger · title · description · body · footer"
      >
        <div
          className="flex justify-center px-8 py-12"
          data-a17-cell="default/light"
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                Open dialog
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Update your workspace</DialogTitle>
                <DialogDescription>
                  Workspace settings affect how blocks, contents, and members
                  are organized.
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <p>
                  You can adjust the workspace name, default locale, and
                  publishing schedule. Changes apply to all members immediately.
                </p>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost" size="sm">
                    Cancel
                  </Button>
                </DialogClose>
                <Button size="sm">Save changes</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </SubSection>

      <SubSection
        label="Destructive"
        caption="icon ornament · type-to-confirm · destructive action"
      >
        <div
          className="flex justify-center px-8 py-12"
          data-a17-cell="destructive/light"
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="destructive-light" size="sm">
                Delete workspace
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-[0.625rem] bg-btn-destructive-light-bg">
                    <AlertTriangleIcon className="size-4.5 text-destructive" />
                  </div>
                  <div className="flex grow flex-col gap-1">
                    <DialogTitle>Delete Northbean?</DialogTitle>
                    <DialogDescription>
                      All blocks, contents, and 4 active member seats will be
                      removed permanently.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <DialogBody>
                <p className="text-[0.6875rem] leading-[0.875rem] font-medium text-muted-foreground">
                  Type Northbean to confirm.
                </p>
                <Input placeholder="Northbean" className="font-mono" />
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" size="sm">
                    Cancel
                  </Button>
                </DialogClose>
                <Button variant="destructive" size="sm">
                  Delete workspace
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </SubSection>
    </Section>
  );
}
