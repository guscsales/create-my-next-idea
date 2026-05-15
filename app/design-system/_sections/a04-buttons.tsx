import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  LinkIcon,
  PlusIcon,
  Trash2Icon
} from 'lucide-react';
import { Button } from '@/packages/ui/core-components/button';
import { Section, SubSection } from '../_components/section';

const VARIANTS = [
  { variant: 'default', label: 'Primary' },
  { variant: 'default-light', label: 'Default light' },
  { variant: 'secondary', label: 'Secondary' },
  { variant: 'outline', label: 'Outline' },
  { variant: 'ghost', label: 'Ghost' },
  { variant: 'destructive', label: 'Destructive' },
  { variant: 'destructive-light', label: 'Destructive light' },
  { variant: 'link', label: 'Link' }
] as const;

const TEXT_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
const ICON_SIZES = ['icon-sm', 'icon-md', 'icon-lg'] as const;

const STATES = [
  { id: 'default', label: 'Default', caption: 'default' },
  { id: 'hover', label: 'Hover', caption: 'hover' },
  { id: 'focus-visible', label: 'Focused', caption: 'focus-visible' },
  { id: 'active', label: 'Active', caption: 'active / pressed' },
  { id: 'disabled', label: 'Disabled', caption: 'disabled' },
  { id: 'loading', label: 'Loading…', caption: 'loading' }
] as const;

function StateLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
      {children}
    </span>
  );
}

function StateCell({
  state,
  label,
  caption
}: {
  state: (typeof STATES)[number]['id'];
  label: string;
  caption: string;
}) {
  if (state === 'default') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <Button variant="default" size="md" data-a04-cell="states/default">
          {label}
        </Button>
        <StateLabel>{caption}</StateLabel>
      </div>
    );
  }

  if (state === 'hover') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <Button
          variant="default"
          size="md"
          className="!bg-[var(--btn-primary-bg-hover)]"
          data-a04-cell="states/hover"
        >
          {label}
        </Button>
        <StateLabel>{caption}</StateLabel>
      </div>
    );
  }

  if (state === 'active') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <Button
          variant="default"
          size="md"
          className="!bg-[var(--btn-primary-bg-active)]"
          data-a04-cell="states/active"
        >
          {label}
        </Button>
        <StateLabel>{caption}</StateLabel>
      </div>
    );
  }

  if (state === 'focus-visible') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <Button
          variant="default"
          size="md"
          className="outline-2 outline-offset-2 outline-[var(--btn-focus-halo)]"
          data-a04-cell="states/focus-visible"
        >
          {label}
        </Button>
        <StateLabel>{caption}</StateLabel>
      </div>
    );
  }

  if (state === 'disabled') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <Button
          variant="default"
          size="md"
          disabled
          data-a04-cell="states/disabled"
        >
          {label}
        </Button>
        <StateLabel>{caption}</StateLabel>
      </div>
    );
  }

  // loading — Paper renders this at full opacity with gap-2 (spinner + label)
  return (
    <div className="flex flex-col items-center gap-1.5">
      <Button
        variant="default"
        size="md"
        handling
        className="!opacity-100 gap-2"
        data-a04-cell="states/loading"
      >
        {label}
      </Button>
      <StateLabel>{caption}</StateLabel>
    </div>
  );
}

function iconForVariant(variant: string) {
  if (variant === 'destructive' || variant === 'destructive-light') {
    return <Trash2Icon />;
  }
  if (variant === 'link') {
    return <LinkIcon />;
  }
  return <PlusIcon />;
}

export function A04Buttons() {
  return (
    <Section
      artboard="A04"
      tier="Atomic"
      title="Buttons"
      description="button.tsx · 8 variants · 8 sizes · 6 states · w/ icons + kbd. Same focus halo on every variant."
    >
      <SubSection
        label="Variants"
        caption="md size · default-light · secondary · outline · ghost · destructive · destructive-light · link"
      >
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map(({ variant, label }) => (
            <Button
              key={variant}
              variant={variant}
              size="md"
              data-a04-cell={`variants/${variant}-md`}
            >
              {label}
            </Button>
          ))}
        </div>
      </SubSection>

      <SubSection
        label="Sizes"
        caption="primary variant · xs → xl · then icon-sm · icon-md · icon-lg"
      >
        <div className="flex flex-wrap items-center gap-3">
          {TEXT_SIZES.map((size) => (
            <Button
              key={size}
              variant="default"
              size={size}
              data-a04-cell={`sizes/${size}`}
            >
              {size}
            </Button>
          ))}
          <span className="text-[10px] font-mono text-muted-foreground/80 mx-2">
            → button.tsx (size=&quot;icon-sm&quot; · &quot;icon-md&quot; ·
            &quot;icon-lg&quot;)
          </span>
          {ICON_SIZES.map((size) => (
            <Button
              key={size}
              variant="default"
              size={size}
              data-a04-cell={`sizes/${size}`}
              aria-label={`Add (${size})`}
            >
              <PlusIcon />
            </Button>
          ))}
        </div>
      </SubSection>

      <SubSection label="States" caption="primary md">
        <div className="flex flex-wrap items-end gap-6">
          {STATES.map((s) => (
            <StateCell
              key={s.id}
              state={s.id}
              label={s.label}
              caption={s.caption}
            />
          ))}
        </div>
      </SubSection>

      <SubSection label="Composed" caption="w/ icons + kbd">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="default"
            size="md"
            className="gap-[7px]"
            data-a04-cell="composed/new-item"
          >
            <PlusIcon />
            New item
          </Button>
          <Button
            variant="outline"
            size="md"
            className="gap-[7px]"
            data-a04-cell="composed/filter"
          >
            Filter
            <ChevronDownIcon />
          </Button>
          <Button
            variant="outline"
            size="md"
            className="gap-[7px]"
            data-a04-cell="composed/open-kbd"
          >
            Open
            <kbd
              data-a04-cell="composed/kbd-badge"
              className="inline-block rounded-sm border border-[var(--btn-kbd-border)] bg-[var(--btn-kbd-bg)] text-[var(--btn-kbd-fg)] font-mono text-[10px] leading-3 py-px px-[5px]"
            >
              ⌘O
            </kbd>
          </Button>
          <Button
            variant="outline"
            size="md"
            className="gap-[7px]"
            data-a04-cell="composed/view-report"
          >
            <ArrowUpRightIcon />
            View report
          </Button>
        </div>
      </SubSection>

      <SubSection
        label="Icon-only variants"
        caption="button.tsx · 8 variants · size=icon-md"
      >
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map(({ variant, label }) => (
            <Button
              key={variant}
              variant={variant}
              size="icon-md"
              aria-label={label}
              data-a04-cell={`icon/${variant}`}
            >
              {iconForVariant(variant)}
            </Button>
          ))}
        </div>
      </SubSection>
    </Section>
  );
}
