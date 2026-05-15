import { Badge } from '@/packages/ui/core-components/badge';
import { Section, SubSection } from '../_components/section';

const VARIANTS = [
  'default',
  'secondary',
  'destructive',
  'success',
  'outline',
  'opposite',
  'violet',
  'emerald',
  'sky',
  'orange',
  'warning',
  'info'
] as const;

const SIZES = [
  { id: 'sm', caption: 'px-1.5 / 10' },
  { id: 'md', caption: 'default · 12' },
  { id: 'lg', caption: 'px-3 py-1 / 13' }
] as const;

const LIFECYCLE_STATES = [
  { id: 'active', label: 'Active', variant: 'success' },
  { id: 'trial', label: 'Trial', variant: 'warning' },
  { id: 'past-due', label: 'Past due', variant: 'destructive' },
  { id: 'canceled', label: 'Canceled', variant: 'destructive' },
  { id: 'unpaid', label: 'Unpaid', variant: 'destructive' },
  { id: 'verified', label: 'Verified', variant: 'success' },
  { id: 'pending', label: 'Pending', variant: 'outline' },
  { id: 'live', label: 'Live', variant: 'success' },
  { id: 'draft', label: 'Draft', variant: 'outline' },
  { id: 'scheduled', label: 'Scheduled', variant: 'warning' },
  { id: 'inactive', label: 'Inactive', variant: 'destructive' }
] as const;

const NAVUSER_FORMS = [
  {
    id: 'caplet-trial',
    caption: 'Caplet · Trial',
    variant: 'warning',
    size: 'sm',
    label: 'Trial',
    solid: false
  },
  {
    id: 'caplet-plan',
    caption: 'Caplet · Plan',
    variant: 'default',
    size: 'sm',
    label: 'Standard',
    solid: false
  },
  {
    id: 'pill-trial-12d',
    caption: 'Pill · Trial 12d',
    variant: 'warning',
    size: 'lg',
    label: '12d trial',
    solid: true
  },
  {
    id: 'pill-active',
    caption: 'Pill · Active',
    variant: 'success',
    size: 'lg',
    label: 'Active',
    solid: false
  },
  {
    id: 'pill-past-due',
    caption: 'Pill · Past due',
    variant: 'destructive',
    size: 'lg',
    label: 'Past due',
    solid: true
  }
] as const;

export function A06Badges() {
  return (
    <Section
      artboard="A06"
      tier="Primitives"
      title="Badges & Status Pills"
      description="Visual taxonomy for tags, counts, and lifecycle status. Same vocabulary across L/D."
    >
      <SubSection label="Badges" caption="badge.tsx · 12 variants × 3 sizes">
        <div className="flex flex-wrap items-center gap-2">
          {VARIANTS.map((v) => (
            <Badge key={v} variant={v} data-a06-cell={`variants/${v}`}>
              {v}
            </Badge>
          ))}
        </div>
      </SubSection>
      <SubSection label="Sizes" caption="badge.tsx (sizes) · 3 different sizes">
        <div className="flex items-center gap-4 pt-1">
          {SIZES.map((s) => (
            <div key={s.id} className="flex flex-col items-center gap-1">
              <Badge
                variant="default"
                size={s.id}
                data-a06-cell={`sizes/${s.id}`}
              >
                {s.id}
              </Badge>
              <span className="text-[0.5625rem]/3 font-mono text-muted-foreground">
                {s.caption}
              </span>
            </div>
          ))}
        </div>
      </SubSection>

      <SubSection
        label="Status pills"
        caption="badge.tsx (withPill) · 12 lifecycle states · dot + uppercase tracked label"
      >
        <div className="flex flex-wrap items-center gap-2">
          {LIFECYCLE_STATES.map((s) => (
            <Badge
              key={s.id}
              variant={s.variant}
              size="md"
              withPill
              data-a06-cell={`pill/${s.id}`}
            >
              {s.label}
            </Badge>
          ))}
          <span
            data-a06-cell="pill/admin-chip"
            className="inline-flex items-center rounded-sm py-px px-1.5 bg-[var(--badge-pill-chip-bg)] text-[var(--badge-pill-chip-fg)] text-[0.5625rem]/3 tracking-[0.16em] uppercase font-semibold"
          >
            Admin chip
          </span>
        </div>
      </SubSection>

      <SubSection
        label="NavUser plan caplets"
        caption="badge.tsx (withPill) · sidebar footer · dropdown readout · pill"
      >
        <div className="flex flex-wrap items-center gap-3.5">
          {NAVUSER_FORMS.map((f) => (
            <div key={f.id} className="flex flex-col gap-1.5">
              <span className="text-[0.5625rem]/3 font-mono uppercase tracking-[0.14em] text-muted-foreground">
                {f.caption}
              </span>
              <Badge
                variant={f.variant}
                size={f.size}
                withPill
                solid={f.solid}
                className="self-start"
                data-a06-cell={`navuser/${f.id}`}
              >
                {f.label}
              </Badge>
            </div>
          ))}
        </div>
      </SubSection>
    </Section>
  );
}
