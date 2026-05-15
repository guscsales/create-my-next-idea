'use client';

import { useForm } from 'react-hook-form';
import { InputSwitch } from '@/packages/ui/core-components/input-switch';
import { Section, SubSection } from '../_components/section';

export function A05InputSwitcher() {
  const { control } = useForm({
    defaultValues: { weeklyPublishing: true, emailDigest: false }
  });

  return (
    <Section
      artboard="A05.7"
      tier="Composite"
      title="InputSwitcher"
      description="input-switch.tsx — title + description + switch · card surface"
    >
      <SubSection
        label="InputSwitcher"
        caption="title + description + switch · card surface"
      >
        <div className="flex gap-3.5">
          <div className="flex-1 min-w-0" data-a05-cell="input-switcher/on">
            <InputSwitch
              name="weeklyPublishing"
              control={control}
              label="Weekly publishing"
              description="Auto-publish each new draft on the scheduled day at 9:00am."
            />
          </div>
          <div className="flex-1 min-w-0" data-a05-cell="input-switcher/off">
            <InputSwitch
              name="emailDigest"
              control={control}
              label="Email digest"
              description="Send a Monday-morning summary of last week's published posts."
            />
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
