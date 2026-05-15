import {
  Avatar,
  AvatarFallback,
  AvatarImage
} from '@/packages/ui/core-components/avatar';
import { Section, SubSection } from '../_components/section';

const SIZES = [
  { size: 'xs', label: 'xs · 24' },
  { size: 'sm', label: 'sm · 32' },
  { size: 'md', label: 'md · 40' },
  { size: 'lg', label: 'lg · 56' }
] as const;

const STATUSES = [
  { status: 'online', caption: 'online · Paper' },
  { status: 'offline', caption: 'offline' },
  { status: 'away', caption: 'away' },
  { status: 'busy', caption: 'busy' }
] as const;

function CellLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
      {children}
    </span>
  );
}

export function A07Avatar() {
  return (
    <Section
      artboard="A07"
      tier="Components · Primitives"
      title="Avatar"
      description="avatar.tsx · image · fallback · skeleton · 4 sizes · status dot · stack"
    >
      <SubSection
        label="Sizes"
        caption="xs 24 · sm 32 · md 40 · lg 56 — fallback initials"
      >
        <div className="flex flex-wrap items-end gap-6">
          {SIZES.map(({ size, label }) => (
            <div
              key={size}
              className="flex flex-col items-center gap-1.5"
              data-a07-cell={`sizes/${size}`}
            >
              <Avatar size={size}>
                <AvatarFallback>GS</AvatarFallback>
              </Avatar>
              <CellLabel>{label}</CellLabel>
            </div>
          ))}
        </div>
      </SubSection>

      <SubSection label="Image" caption="md · real src loads, fallback hidden">
        <div className="flex items-end gap-6">
          <div
            className="flex flex-col items-center gap-1.5"
            data-a07-cell="image/loaded"
          >
            <Avatar size="md">
              <AvatarImage
                src="https://i.pravatar.cc/120?img=11"
                alt="Sample avatar"
              />
              <AvatarFallback>GS</AvatarFallback>
            </Avatar>
            <CellLabel>image loaded</CellLabel>
          </div>
        </div>
      </SubSection>

      <SubSection
        label="Fallback"
        caption="md · no src, initials shown — same surface as filled body"
      >
        <div className="flex items-end gap-6">
          <div
            className="flex flex-col items-center gap-1.5"
            data-a07-cell="fallback/initials"
          >
            <Avatar size="md">
              <AvatarFallback>GS</AvatarFallback>
            </Avatar>
            <CellLabel>fallback initials</CellLabel>
          </div>
        </div>
      </SubSection>

      <SubSection
        label="Skeleton"
        caption="md · loading=true — dashed border, animate-pulse"
      >
        <div className="flex items-end gap-6">
          <div
            className="flex flex-col items-center gap-1.5"
            data-a07-cell="skeleton/loading"
          >
            <Avatar size="md" loading />
            <CellLabel>loading</CellLabel>
          </div>
        </div>
      </SubSection>

      <SubSection
        label="Status dot"
        caption="md · 12px ring matches surface · online (Paper) + offline · away · busy"
      >
        <div className="flex flex-wrap items-end gap-6">
          {STATUSES.map(({ status, caption }) => (
            <div
              key={status}
              className="flex flex-col items-center gap-1.5"
              data-a07-cell={`status/${status}`}
            >
              <Avatar size="md" status={status}>
                <AvatarFallback>MC</AvatarFallback>
              </Avatar>
              <CellLabel>{caption}</CellLabel>
            </div>
          ))}
        </div>
      </SubSection>

      <SubSection
        label="Stack"
        caption="sm · -ml-2.5 overlap · 2px ring matches stack seam · +4 overflow"
      >
        <div className="flex items-end gap-6">
          <div
            className="flex flex-col items-start gap-1.5"
            data-a07-cell="stack/sample"
          >
            <div className="flex items-center [font-synthesis:none]">
              <Avatar
                size="sm"
                className="ring-2 ring-[var(--avatar-stack-ring)]"
              >
                <AvatarFallback>RL</AvatarFallback>
              </Avatar>
              <Avatar
                size="sm"
                className="-ml-2.5 ring-2 ring-[var(--avatar-stack-ring)] !bg-[#C24E3A]"
              >
                <AvatarFallback>DP</AvatarFallback>
              </Avatar>
              <Avatar
                size="sm"
                className="-ml-2.5 ring-2 ring-[var(--avatar-stack-ring)] !bg-cmni-slate"
              >
                <AvatarFallback>AT</AvatarFallback>
              </Avatar>
              <span
                className="relative -ml-2.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[0.5rem]
                           ring-2 ring-[var(--avatar-stack-ring)]
                           bg-[#1B1D20] dark:bg-[var(--avatar-bg)]
                           border-2 border-[#2C2F33] dark:border-[#E8EAED]
                           font-mono font-semibold text-[10px] leading-3 text-[#A8A29B] dark:text-[#6B7280]"
                data-a07-cell="stack/overflow"
              >
                +4
              </span>
            </div>
            <CellLabel>4 stacked · 2px stack ring</CellLabel>
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
