'use client';

import { ClockIcon, PlusIcon, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/packages/ui/core-components/button';
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut
} from '@/packages/ui/core-components/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/packages/ui/core-components/popover';
import { Section, SubSection } from '../_components/section';

function QuickSharePopover() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="md">
          Open share popover
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[22.8125rem]"
        data-a12-cell="popover/quick-share"
      >
        <div className="flex items-center justify-between">
          <span className="text-popover-foreground text-[0.8125rem] leading-4 font-medium">
            Quick share
          </span>
          <PopoverPrimitiveClose>
            <XIcon className="text-text-tertiary size-3 shrink-0" />
          </PopoverPrimitiveClose>
        </div>
        <p className="text-muted-foreground text-xs leading-4">
          Copy a public link or invite teammates by email.
        </p>
        <div className="bg-accent flex items-center gap-1.5 rounded-md px-2.5 py-1.5">
          <code className="text-popover-foreground grow font-mono text-[0.6875rem] leading-[0.875rem]">
            example.com/p/abc123
          </code>
          <button
            type="button"
            className="text-popover-foreground cursor-pointer font-sans text-[0.6875rem] leading-[0.875rem] font-medium hover:opacity-70"
          >
            Copy
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function PopoverPrimitiveClose({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label="Close"
      className="cursor-pointer hover:opacity-70"
    >
      {children}
    </button>
  );
}

function CommandPaletteDemo() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        size="md"
        onClick={() => setOpen(true)}
        data-a12-cell="command/trigger"
      >
        Open command palette
        <span className="text-text-tertiary ml-2 rounded-sm bg-[#F2F3F5] px-1.25 py-0.5 font-mono text-[0.625rem] leading-3 font-medium">
          ⌘K
        </span>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        showCloseButton={false}
        className="max-w-[21.0625rem]"
      >
        <CommandInput placeholder="Type a command…" shortcut="⌘K" />
        <CommandList>
          <CommandGroup heading="Suggestions">
            <CommandItem>
              <PlusIcon />
              <span className="grow">New post</span>
              <CommandShortcut>⌘N</CommandShortcut>
            </CommandItem>
            <CommandItem>
              <ClockIcon />
              <span className="grow">Schedule for later</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

export function A12Floating() {
  return (
    <Section
      artboard="A12"
      tier="Atomic — Primitives"
      title="Floating"
      description="popover.tsx · command.tsx (cmd-K). Click a trigger to open. Press ⌘K (or Ctrl+K) to toggle the command palette."
    >
      <SubSection
        label="popover.tsx"
        caption="general-purpose floating panel · 10px radius · 14px padding"
      >
        <div className="flex items-start gap-12 py-12">
          <QuickSharePopover />
        </div>
      </SubSection>

      <SubSection
        label="command.tsx (cmd-K)"
        caption="search input · grouped item list · keyboard shortcut chip"
      >
        <div className="flex items-start gap-12 py-12">
          <CommandPaletteDemo />
        </div>
      </SubSection>
    </Section>
  );
}
