import { Skeleton } from '@/packages/ui/core-components/skeleton';
import { Section, SubSection } from '../_components/section';

export function A20Skeleton() {
  return (
    <Section
      artboard="A20"
      tier="Atomic"
      title="Skeleton"
      description="skeleton.tsx · async loading placeholder. Strong / soft tones resolve via --skeleton-strong / --skeleton-soft tokens; both collapse to a single fill in dark."
    >
      <SubSection
        label="Variants"
        caption="avatar+lines · stacked-lines · label+block"
      >
        <div className="flex gap-4 max-w-3xl">
          <div
            data-a20-cell="avatar+lines"
            className="flex-1 flex items-center gap-3 rounded-[0.625rem] border border-card-border bg-card p-3"
          >
            <Skeleton className="size-8 rounded-[0.5rem]" />
            <div className="flex flex-col grow gap-1.5">
              <Skeleton className="w-[60%] h-2.5" />
              <Skeleton className="w-[40%] h-2 bg-skeleton-soft" />
            </div>
          </div>

          <div
            data-a20-cell="stacked-lines"
            className="flex-1 flex flex-col gap-1.5 rounded-[0.625rem] border border-card-border bg-card p-3"
          >
            <Skeleton className="w-[90%] h-2.5" />
            <Skeleton className="w-[70%] h-2.5" />
            <Skeleton className="w-[50%] h-2.5 bg-skeleton-soft" />
          </div>

          <div
            data-a20-cell="label+block"
            className="flex-1 flex flex-col gap-2 rounded-[0.625rem] border border-card-border bg-card p-3"
          >
            <Skeleton className="w-full h-2 bg-skeleton-soft" />
            <Skeleton className="w-full h-8 rounded-[0.5rem]" />
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
