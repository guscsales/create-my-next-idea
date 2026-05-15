import { HelpCircleIcon, PanelLeftIcon, SearchIcon } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger
} from '@/packages/ui/core-components/tooltip';
import { Section, SubSection } from '../_components/section';

function IconTriggerButton({
  children,
  ...props
}: React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="flex items-center justify-center size-[1.875rem] rounded-[0.4375rem] border border-border text-foreground"
      {...props}
    >
      {children}
    </button>
  );
}

function SearchTriggerButton(props: React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="flex items-center gap-1.5 rounded-[0.4375rem] border border-border px-2.5 py-1.5 text-xs text-muted-foreground"
      {...props}
    >
      <SearchIcon className="size-3.5 text-muted-foreground" />
      <span>Search…</span>
    </button>
  );
}

export function A08Tooltip() {
  return (
    <Section
      artboard="A08"
      tier="Atomic"
      title="Tooltip"
      description="tooltip.tsx · top · bottom · with-shortcut. Surface inverts in dark via --tooltip-bg / --tooltip-fg tokens."
    >
      <SubSection
        label="Directions"
        caption="top · right · bottom · left · arrow centers on trigger any side"
      >
        <div className="flex items-center gap-12 px-8 py-12">
          <div
            className="flex flex-col items-center"
            data-a08-cell="directions/top"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <IconTriggerButton aria-label="Toggle sidebar">
                  <PanelLeftIcon className="size-3.5" />
                </IconTriggerButton>
              </TooltipTrigger>
              <TooltipContent side="top">Tooltip on top</TooltipContent>
            </Tooltip>
          </div>

          <div
            className="flex flex-col items-center"
            data-a08-cell="directions/right"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <IconTriggerButton aria-label="Help">
                  <HelpCircleIcon className="size-3.5" />
                </IconTriggerButton>
              </TooltipTrigger>
              <TooltipContent side="right">Tooltip on right</TooltipContent>
            </Tooltip>
          </div>

          <div
            className="flex flex-col items-center"
            data-a08-cell="directions/bottom"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <IconTriggerButton aria-label="Help">
                  <HelpCircleIcon className="size-3.5" />
                </IconTriggerButton>
              </TooltipTrigger>
              <TooltipContent side="bottom">Tooltip on bottom</TooltipContent>
            </Tooltip>
          </div>

          <div
            className="flex flex-col items-center"
            data-a08-cell="directions/left"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <IconTriggerButton aria-label="Toggle sidebar">
                  <PanelLeftIcon className="size-3.5" />
                </IconTriggerButton>
              </TooltipTrigger>
              <TooltipContent side="left">Tooltip on left</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </SubSection>

      <SubSection
        label="Variants"
        caption="default · with-shortcut · hover to reveal"
      >
        <div className="flex items-center gap-7 py-6">
          <div
            className="flex flex-col items-center"
            data-a08-cell="variants/default"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <IconTriggerButton aria-label="Help">
                  <HelpCircleIcon className="size-3.5" />
                </IconTriggerButton>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Help · 1.4k articles
              </TooltipContent>
            </Tooltip>
          </div>

          <div
            className="flex flex-col items-center"
            data-a08-cell="variants/with-shortcut"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <SearchTriggerButton aria-label="Search" />
              </TooltipTrigger>
              <TooltipContent side="top">
                Search
                <TooltipShortcut>⌘K</TooltipShortcut>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
