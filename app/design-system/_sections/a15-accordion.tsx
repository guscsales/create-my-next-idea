import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/packages/ui/core-components/accordion';
import { Badge } from '@/packages/ui/core-components/badge';
import { Section, SubSection } from '../_components/section';

export function A15Accordion() {
  return (
    <Section
      artboard="A15"
      tier="Atomic"
      title="Accordion"
      description="accordion.tsx · collapsed · expanded · with-badge · disabled. Surface inverts in dark via --border / --foreground / --muted-foreground tokens; chevron uses --text-tertiary in light, --foreground in dark."
    >
      <SubSection
        label="Variants"
        caption="expanded · collapsed · with-badge · disabled · click headers to toggle"
      >
        <div className="max-w-[45rem]" data-a15-cell="variants/panel">
          <div className="overflow-hidden rounded-lg border border-border">
            <Accordion type="single" collapsible>
              <AccordionItem value="schedule" data-a15-cell="variants/expanded">
                <AccordionTrigger>
                  <span className="grow text-left">Posting schedule</span>
                  <Badge withPill variant="success" size="sm">
                    Active
                  </Badge>
                </AccordionTrigger>
                <AccordionContent>
                  Three weekly posts dispatched Monday, Wednesday, and Friday at
                  09:00 GMT-3. Pre-fills SEO metadata using the workspace&apos;s
                  keyword plan.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="tone" data-a15-cell="variants/with-meta">
                <AccordionTrigger>
                  <span className="grow text-left">Tone &amp; voice</span>
                  <span className="font-mono text-[0.6875rem]/3.5 font-medium text-muted-foreground">
                    3 rules
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  Friendly, plain-spoken, second-person. Avoid jargon unless the
                  reader has opted in via tag preferences.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem
                value="forbidden"
                data-a15-cell="variants/collapsed"
              >
                <AccordionTrigger>
                  <span className="grow text-left">Forbidden topics</span>
                  <span className="font-mono text-[0.6875rem]/3.5 font-medium text-muted-foreground">
                    12 entries
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  Competitors, regulatory grey areas, and any topic flagged in
                  the brand-safety review.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem
                value="approval"
                disabled
                data-a15-cell="variants/disabled"
              >
                <AccordionTrigger>
                  <span className="grow text-left">Approval workflow</span>
                  <Badge
                    withPill
                    variant="default"
                    size="sm"
                    className="text-muted-foreground"
                  >
                    Soon
                  </Badge>
                </AccordionTrigger>
                <AccordionContent>
                  Draft → reviewer → publisher hand-off coming in the next
                  release.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
