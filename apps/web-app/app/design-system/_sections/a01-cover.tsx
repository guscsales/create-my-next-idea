import { Section } from '../_components/section';

const INDEX = [
  { id: 'A01', tier: 'Reference', title: 'Cover & Index' },
  { id: 'A02', tier: 'Foundation', title: 'Color & Surface Tokens' },
  {
    id: 'A03',
    tier: 'Foundation',
    title: 'Type · Spacing · Radius · Elevation'
  },
  { id: 'A04', tier: 'Atomic', title: 'Buttons' },
  { id: 'A05', tier: 'Atomic', title: 'Form Controls' },
  { id: 'A06', tier: 'Atomic', title: 'Badges & Status Pills' },
  { id: 'A07', tier: 'Atomic', title: 'Avatar · Tooltip · Dropdown · Tabs' },
  { id: 'A08', tier: 'Atomic', title: 'Cards · Alerts · Accordion' },
  { id: 'A09', tier: 'Composite', title: 'Dialog & Sheet' },
  { id: 'A10', tier: 'Composite', title: 'Sidebar Anatomy' },
  { id: 'A11', tier: 'Composite', title: 'AppPageHeader & Content' },
  { id: 'A12', tier: 'Composite', title: 'DataTable Anatomy' },
  { id: 'A13', tier: 'Composite', title: 'Detail Sheet Form' }
];

export function A01Cover() {
  return (
    <Section
      artboard="A01"
      tier="Reference"
      title="Cover & Index"
      description="Live reference of every Paper artboard, rendered with the actual Create My Next Idea components. Each section mirrors a Paper artboard 1:1 so we can verify the codebase against the design source of truth."
    >
      <ul className="divide-y divide-border border-y border-border">
        {INDEX.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#${entry.id.toLowerCase()}`}
              className="flex items-baseline gap-6 py-4 text-foreground hover:bg-muted/40 -mx-4 px-4 transition-colors group"
            >
              <span className="font-mono text-xs text-muted-foreground w-10 group-hover:text-foreground transition-colors">
                {entry.id}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground w-24">
                {entry.tier}
              </span>
              <span className="font-heading text-xl tracking-tight flex-1">
                {entry.title}
              </span>
              <span className="text-muted-foreground text-sm group-hover:text-foreground transition-colors">
                ↗
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
