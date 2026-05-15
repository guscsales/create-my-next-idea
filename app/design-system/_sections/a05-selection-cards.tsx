'use client';

import {
  BoxedRadioGroupItem,
  RadioGroup
} from '@/packages/ui/core-components/radio-group';
import { Section, SubSection } from '../_components/section';

export function A05SelectionCards() {
  return (
    <Section
      artboard="A05.5"
      tier="Atomic"
      title="Selection cards"
      description="radio-group.tsx · boxed variant"
    >
      <SubSection
        label="Selection cards"
        caption="radio-group.tsx · boxed variant · 13px label · 12px/14px padding · 10px radius"
      >
        <div className="max-w-2xl">
          <span className="mb-1.5 block text-xs leading-4 font-medium text-foreground">
            Publish date & time
          </span>
          <RadioGroup
            defaultValue="schedule"
            className="flex w-full gap-2.5"
            data-a05-cell="selection-cards/group"
          >
            <BoxedRadioGroupItem
              value="now"
              label="Now"
              data-a05-cell="selection-cards/now"
            />
            <BoxedRadioGroupItem
              value="schedule"
              label="Schedule"
              data-a05-cell="selection-cards/schedule"
            />
            <BoxedRadioGroupItem
              value="recurring"
              label="Recurring"
              data-a05-cell="selection-cards/recurring"
            />
          </RadioGroup>
        </div>
      </SubSection>
    </Section>
  );
}
