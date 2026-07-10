import { Section, SubSection } from '../_components/section';

const SURFACE = [
  { name: 'background', token: '--background' },
  { name: 'card', token: '--card' },
  { name: 'muted', token: '--muted' },
  { name: 'secondary', token: '--secondary' },
  { name: 'muted-soft', token: '--muted-soft' }
];

const INK = [
  { name: 'foreground', token: '--foreground' },
  { name: 'primary', token: '--primary' },
  { name: 'muted-foreground', token: '--muted-foreground' },
  { name: 'sidebar-foreground', token: '--sidebar-foreground' }
];

const HAIRLINE = [
  { name: 'border', token: '--border' },
  { name: 'input', token: '--input' },
  { name: 'hairline', token: '--hairline' },
  { name: 'ring', token: '--ring' }
];

const SEMANTIC = [
  { name: 'destructive', token: '--destructive' },
  { name: 'warning', token: '--warning' },
  { name: 'info', token: '--info' },
  { name: 'success', token: '--success' }
];

const BRAND = [
  { name: 'cmni-gold', token: '--color-cmni-gold' },
  { name: 'gold-hover', token: '--color-cmni-gold-hover' },
  { name: 'slate', token: '--color-cmni-slate' },
  { name: 'dark', token: '--color-cmni-dark' }
];

const STATUS = [
  { name: 'active', token: '--status-active' },
  { name: 'trial', token: '--status-trial' },
  { name: 'past-due', token: '--status-past-due' },
  { name: 'pending', token: '--status-pending' }
];

function Swatch({ name, token }: { name: string; token: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className="h-16 rounded-md border border-border"
        style={{ backgroundColor: `var(${token})` }}
      />
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-medium text-foreground">{name}</span>
        <span
          className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground"
          data-token-readout={token}
        />
      </div>
    </div>
  );
}

function SwatchGroup({
  label,
  caption,
  items
}: {
  label: string;
  caption: string;
  items: { name: string; token: string }[];
}) {
  return (
    <SubSection label={label} caption={caption}>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {items.map((item) => (
          <Swatch key={item.token} {...item} />
        ))}
      </div>
    </SubSection>
  );
}

function Mode({
  scheme,
  children
}: {
  scheme: 'light' | 'dark';
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${scheme} bg-background text-foreground border border-border rounded-lg p-6`}
    >
      <div className="flex items-center gap-2 mb-6">
        <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          {scheme === 'light' ? 'Light · :root' : 'Dark · .dark'}
        </span>
      </div>
      <div className="space-y-8">{children}</div>
    </div>
  );
}

export function A02Color() {
  const groups = (
    <>
      <SwatchGroup
        label="Surface"
        caption="background · card · muted · secondary"
        items={SURFACE}
      />
      <SwatchGroup
        label="Ink"
        caption="foreground · primary · muted-fg"
        items={INK}
      />
      <SwatchGroup
        label="Hairline"
        caption="border · input · hairline · ring"
        items={HAIRLINE}
      />
      <SwatchGroup
        label="Semantic"
        caption="destructive · warning · info · success"
        items={SEMANTIC}
      />
      <SwatchGroup
        label="Brand"
        caption="cmni-gold · slate · dark"
        items={BRAND}
      />
      <SwatchGroup label="Status" caption="app-derived" items={STATUS} />
    </>
  );

  return (
    <Section
      artboard="A02"
      tier="Foundation"
      title="Color & Surface Tokens"
      description="Source: app/globals.css · Light :root + .dark overrides side-by-side."
    >
      <div className="grid lg:grid-cols-2 gap-6">
        <Mode scheme="light">{groups}</Mode>
        <Mode scheme="dark">{groups}</Mode>
      </div>
    </Section>
  );
}
