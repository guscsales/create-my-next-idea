import { ChevronRightIcon } from 'lucide-react';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import { Section, SubSection } from '../_components/section';

function WorkspaceDetailsContent() {
  return (
    <>
      <CardHeader>
        <CardContent className="gap-1">
          <CardTitle>Workspace details</CardTitle>
          <CardDescription>Brand and meta visible to clients.</CardDescription>
        </CardContent>
      </CardHeader>
      <div className="h-px shrink-0 bg-[var(--color-card-border)]" />
      <div className="flex flex-col gap-1.5">
        <div className="font-sans font-medium text-[0.6875rem] leading-[0.875rem] text-muted-foreground">
          Name
        </div>
        <div className="font-sans font-semibold text-sm leading-[1.125rem] text-card-foreground">
          Create My Next Idea
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="font-sans font-medium text-[0.6875rem] leading-[0.875rem] text-muted-foreground">
          Domain
        </div>
        <div className="font-mono font-medium text-[0.8125rem] leading-4 text-card-foreground">
          example.com
        </div>
      </div>
    </>
  );
}

function StandardPlanContent() {
  return (
    <>
      <CardHeader>
        <CardContent className="gap-1">
          <CardTitle>Standard plan</CardTitle>
          <CardDescription>Up to 6 contents per month.</CardDescription>
        </CardContent>
        <CardAction>
          <ChevronRightIcon className="size-3.5" />
        </CardAction>
      </CardHeader>
      <div className="flex items-baseline gap-1">
        <span className="font-heading font-medium text-[2.25rem] leading-[2.75rem] tracking-[-0.025em] text-card-foreground">
          $49
        </span>
        <span className="font-sans font-medium text-[0.8125rem] leading-4 text-muted-foreground">
          / month
        </span>
      </div>
      <CardFooter className="font-sans font-medium text-[0.6875rem] leading-[0.875rem] text-[var(--color-badge-success-fg)]">
        Active until 09/13/2026
      </CardFooter>
    </>
  );
}

export function A13Cards() {
  return (
    <Section
      artboard="A13"
      tier="Atomic"
      title="Cards"
      description="card.tsx · default · clickable · loading · with-actions. Surface and hairline shift in dark via --card / --card-border tokens."
    >
      <SubSection
        label="Variants"
        caption="default · clickable · with-actions · loading"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl">
          <div data-a13-cell="default">
            <Card>
              <WorkspaceDetailsContent />
            </Card>
          </div>

          <div data-a13-cell="clickable">
            <Card clickable>
              <WorkspaceDetailsContent />
            </Card>
          </div>

          <div data-a13-cell="with-actions">
            <Card clickable>
              <StandardPlanContent />
            </Card>
          </div>

          <div data-a13-cell="loading">
            <Card loading />
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
