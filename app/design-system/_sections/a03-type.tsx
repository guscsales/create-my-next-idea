import { Section, SubSection } from '../_components/section';

const TYPE_SCALE = [
  {
    name: 'H1',
    spec: '60 / 64',
    cls: 'font-heading text-6xl tracking-tight',
    sample: 'The cure for noise'
  },
  {
    name: 'H2',
    spec: '36 / 42',
    cls: 'font-heading text-4xl tracking-tight',
    sample: 'A quieter admin surface'
  },
  {
    name: 'H3',
    spec: '24 / 30',
    cls: 'font-heading text-2xl tracking-tight',
    sample: 'Section heading set in serif'
  },
  {
    name: 'Body',
    spec: '14 / 20',
    cls: 'text-sm leading-5',
    sample:
      'Default reading size for paragraphs and table cells. Aim for 60–72ch line length.'
  },
  {
    name: 'Body sm',
    spec: '13 / 18',
    cls: 'text-[13px] leading-[18px]',
    sample: 'Compact body for sidebar items, dropdowns, and dense rows.'
  },
  {
    name: 'Caption',
    spec: '12 / 16',
    cls: 'text-xs leading-4',
    sample: 'Muted helper, breadcrumb, footer meta.'
  },
  {
    name: 'Label',
    spec: '10 / 14',
    cls: 'text-[10px] leading-[14px] uppercase tracking-widest font-medium',
    sample: 'Section label · pill text · eyebrow'
  },
  {
    name: 'Mono',
    spec: '12 / 16',
    cls: 'font-mono text-xs leading-4',
    sample: '04/13/2026 · 8:06 PM · { "key": "value" }'
  }
];

const SPACING = [4, 8, 12, 16, 24, 32, 48, 64];

const RADIUS = [
  { name: 'sm', value: '4', cls: 'rounded-sm' },
  { name: 'md', value: '6', cls: 'rounded-md' },
  { name: 'base', value: '8', cls: 'rounded-base' },
  { name: 'lg', value: '12', cls: 'rounded-lg' },
  { name: 'xl', value: '18', cls: 'rounded-xl' },
  { name: 'full', value: '∞', cls: 'rounded-full' }
];

const ELEVATION = [
  { name: 'hairline', shadow: 'shadow-[var(--shadow-hairline)]' },
  { name: 'drop sm', shadow: 'shadow-[var(--shadow-drop-sm)]' },
  { name: 'overlay', shadow: 'shadow-[var(--shadow-overlay)]' },
  { name: 'modal', shadow: 'shadow-[var(--shadow-modal)]' }
];

export function A03Type() {
  return (
    <Section
      artboard="A03"
      tier="Foundation"
      title="Type · Spacing · Radius · Elevation"
      description="Geist Sans body · Source Serif 4 headings · Geist Mono numerics. 4-base spacing scale, radius family, elevation tiers, focus-ring."
    >
      <div className="grid lg:grid-cols-[2fr_1fr] gap-12">
        <div className="space-y-8">
          <SubSection
            label="Type Scale"
            caption="font-sans · font-heading · font-mono"
          >
            <div className="space-y-6 border border-border rounded-lg p-6 bg-card">
              {TYPE_SCALE.map((t) => (
                <div
                  key={t.name}
                  className="grid grid-cols-[80px_64px_1fr] gap-4 items-baseline"
                >
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {t.name}
                  </span>
                  <span className="font-mono text-[10px] tracking-wider text-muted-foreground">
                    {t.spec}
                  </span>
                  <span className={t.cls}>{t.sample}</span>
                </div>
              ))}
            </div>
          </SubSection>
        </div>

        <div className="space-y-8">
          <SubSection label="Spacing" caption="4px base">
            <div className="border border-border rounded-lg p-6 bg-card">
              <div className="flex items-end gap-3">
                {SPACING.map((s) => (
                  <div key={s} className="flex flex-col items-center gap-2">
                    <div
                      className="bg-foreground rounded-sm"
                      style={{ width: `${s}px`, height: `${s}px` }}
                    />
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {s}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </SubSection>

          <SubSection label="Radius" caption="--radius 0.625rem · 10px">
            <div className="border border-border rounded-lg p-6 bg-card">
              <div className="flex items-end gap-3 flex-wrap">
                {RADIUS.map((r) => (
                  <div
                    key={r.name}
                    className="flex flex-col items-center gap-2"
                  >
                    <div
                      className={`size-12 border border-border bg-muted ${r.cls}`}
                    />
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {r.name} · {r.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </SubSection>

          <SubSection
            label="Elevation"
            caption="hairline · drop · overlay · modal"
          >
            <div className="border border-border rounded-lg p-6 bg-card">
              <div className="grid grid-cols-2 gap-4">
                {ELEVATION.map((e) => (
                  <div
                    key={e.name}
                    className="flex flex-col items-center gap-2"
                  >
                    <div
                      className={`size-20 rounded-md bg-card border border-border ${e.shadow}`}
                    />
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {e.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </SubSection>

          <SubSection label="Focus ring" caption="2px ring · ring offset 2px">
            <div className="border border-border rounded-lg p-6 bg-card flex items-center gap-4">
              <button
                type="button"
                className="bg-foreground text-background text-xs font-medium rounded-md px-3 h-8 ring-2 ring-ring/50 ring-offset-2 ring-offset-background"
              >
                Focused button
              </button>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-mono text-foreground">
                  ring · #D4A85352
                </span>
                <span className="text-xs text-muted-foreground">
                  All interactive primitives use the same gold focus halo.
                </span>
              </div>
            </div>
          </SubSection>
        </div>
      </div>
    </Section>
  );
}
