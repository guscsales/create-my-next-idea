'use client';

import { MoreHorizontalIcon, Trash2Icon } from 'lucide-react';
import { Avatar } from '@/packages/ui/core-components/avatar';
import { Button } from '@/packages/ui/core-components/button';
import { Input } from '@/packages/ui/core-components/input';
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/packages/ui/core-components/sheet';
import { Section, SubSection } from '../_components/section';

export function A18Sheet() {
  return (
    <Section
      artboard="A18"
      tier="Overlay"
      title="Sheet"
      description="sheet.tsx · side: right · sticky footer · multi-section. Click the trigger to open — interactive, no defaultOpen."
    >
      <SubSection
        label="Default"
        caption="trigger · header (avatar + title + subtitle + overflow + close) · scrollable multi-section body · sticky footer (destructive ↔ cancel / save)"
      >
        <div
          className="flex justify-center px-8 py-12"
          data-a18-cell="default/light"
        >
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm">
                Open sheet
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar size="sm">RL</Avatar>
                  <div className="flex flex-col gap-px min-w-0">
                    <SheetTitle>Edit user</SheetTitle>
                    <SheetDescription>roberto@example.com</SheetDescription>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="More options"
                  className="text-input-icon-fg inline-flex size-7 shrink-0 items-center justify-center rounded-[0.4375rem] cursor-pointer transition-colors hover:bg-accent"
                >
                  <MoreHorizontalIcon className="size-3.5" />
                </button>
              </SheetHeader>

              <SheetBody>
                <section className="flex flex-col gap-2">
                  <h4 className="text-[0.625rem] leading-3 font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Profile
                  </h4>
                  <Input label="Name" defaultValue="Roberto Lima" />
                  <Input label="Email" defaultValue="roberto@example.com" />
                </section>

                <section className="flex flex-col gap-2">
                  <h4 className="text-[0.625rem] leading-3 font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Workspace
                  </h4>
                  <Input label="Display name" defaultValue="Roberto" />
                </section>
              </SheetBody>

              <SheetFooter className="sm:justify-between">
                <Button variant="destructive-light" size="sm">
                  <Trash2Icon />
                  Deactivate
                </Button>
                <div className="flex gap-2">
                  <SheetClose asChild>
                    <Button variant="outline" size="md">
                      Cancel
                    </Button>
                  </SheetClose>
                  <Button variant="default" size="md">
                    Save changes
                  </Button>
                </div>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </SubSection>
    </Section>
  );
}
