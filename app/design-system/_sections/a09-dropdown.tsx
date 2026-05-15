import {
  ChevronDownIcon,
  CommandIcon,
  CopyIcon,
  DownloadIcon,
  PencilIcon,
  Trash2Icon
} from 'lucide-react';
import { Button } from '@/packages/ui/core-components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from '@/packages/ui/core-components/dropdown-menu';
import { Section, SubSection } from '../_components/section';

export function A09Dropdown() {
  return (
    <Section
      artboard="A09"
      tier="Primitive"
      title="Dropdown"
      description="dropdown-menu.tsx · trigger · content · with-icons · destructive · separator. Click the trigger to open — interactive, no defaultOpen."
    >
      <SubSection
        label="Anatomy"
        caption="trigger · with-icons · shortcut · sub-trigger · separator · label · destructive"
      >
        <div
          className="flex justify-center px-8 py-12"
          data-a09-cell="anatomy/light"
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                Actions
                <ChevronDownIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={4}>
              <DropdownMenuItem>
                <PencilIcon />
                <span className="grow">Edit</span>
                <DropdownMenuShortcut className="inline-flex items-center gap-0.5">
                  <CommandIcon className="size-2.5" />E
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <CopyIcon />
                <span className="grow">Duplicate</span>
                <DropdownMenuShortcut className="inline-flex items-center gap-0.5">
                  <CommandIcon className="size-2.5" />D
                </DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <DownloadIcon />
                  <span className="grow">Export</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem>Export as PDF</DropdownMenuItem>
                  <DropdownMenuItem>Export as CSV</DropdownMenuItem>
                  <DropdownMenuItem>Export as JSON</DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Danger zone</DropdownMenuLabel>
              <DropdownMenuItem variant="destructive">
                <Trash2Icon />
                <span className="grow">Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SubSection>
    </Section>
  );
}
