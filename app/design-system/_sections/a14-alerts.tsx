import { AlertTriangle, Check, Info, XCircle } from 'lucide-react';
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle
} from '@/packages/ui/core-components/alert';
import { Section, SubSection } from '../_components/section';

export function A14Alerts() {
  return (
    <Section
      artboard="A14"
      tier="Components · Surfaces"
      title="Alerts"
      description="alert.tsx · 5 variants · icon + title + description + action"
    >
      <SubSection
        label="Variants"
        caption="default · info · success · warning · destructive"
      >
        <div className="flex flex-col gap-3 max-w-3xl">
          <div data-a14-cell="default">
            <Alert>
              <Info />
              <AlertTitle>Heads up</AlertTitle>
              <AlertDescription>
                You can pause publishing while testing — schedules will resume
                when reactivated.
              </AlertDescription>
              <AlertAction>Learn more</AlertAction>
            </Alert>
          </div>

          <div data-a14-cell="info">
            <Alert variant="info">
              <Info />
              <AlertTitle>New: scheduled posts</AlertTitle>
              <AlertDescription>
                Queue posts up to 30 days in advance and we&apos;ll publish on
                time.
              </AlertDescription>
            </Alert>
          </div>

          <div data-a14-cell="success">
            <Alert variant="success">
              <Check />
              <AlertTitle>Workspace verified</AlertTitle>
              <AlertDescription>
                Your DNS records are valid — emails will use example.com.
              </AlertDescription>
            </Alert>
          </div>

          <div data-a14-cell="warning">
            <Alert variant="warning">
              <AlertTriangle />
              <AlertTitle>Trial ends in 3 days</AlertTitle>
              <AlertDescription>
                Add a payment method to keep generating posts.
              </AlertDescription>
              <AlertAction>Add card</AlertAction>
            </Alert>
          </div>

          <div data-a14-cell="destructive">
            <Alert variant="destructive">
              <XCircle />
              <AlertTitle>Payment failed</AlertTitle>
              <AlertDescription>
                Your card was declined on 04/12/2026 — invoice #INV-1041 is
                overdue.
              </AlertDescription>
              <AlertAction>Update card</AlertAction>
            </Alert>
          </div>
        </div>
      </SubSection>
    </Section>
  );
}
