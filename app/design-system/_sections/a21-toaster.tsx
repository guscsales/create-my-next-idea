'use client';

import { Button } from '@/packages/ui/core-components/button';
import { Toaster, toast } from '@/packages/ui/core-components/toaster';
import { Section, SubSection } from '../_components/section';

export function A21Toaster() {
  return (
    <Section
      artboard="A21"
      tier="Overlay"
      title="Toaster"
      description="toaster.tsx · success · error · info · stacked. Click a trigger to fire — toasts dismiss naturally. Surface, border, icon, and shadow shift in dark via tokens."
    >
      <SubSection label="Triggers" caption="success · error · info · stacked">
        <div
          className="flex flex-wrap justify-center gap-3 px-8 py-12"
          data-a21-cell="triggers"
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toast.success('Post scheduled', {
                description: 'Publishing Mon · 9:00 AM'
              })
            }
          >
            Show success
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toast.error('Webhook failed', {
                description: 'Stripe responded with 502 · retrying in 30s'
              })
            }
          >
            Show error
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              toast.info('Draft saved', {
                description: 'All changes synced'
              })
            }
          >
            Show info
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              toast.success('Post scheduled', {
                description: 'Publishing Mon · 9:00 AM'
              });
              toast.error('Webhook failed', {
                description: 'Stripe responded with 502 · retrying in 30s'
              });
              toast.info('Draft saved', {
                description: 'All changes synced'
              });
            }}
          >
            Show stacked
          </Button>
        </div>
      </SubSection>

      <Toaster expand />
    </Section>
  );
}
