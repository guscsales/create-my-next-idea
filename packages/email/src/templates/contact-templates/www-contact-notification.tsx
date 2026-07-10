import { Hr, Section, Text } from '@react-email/components';
import { BaseEmail } from '../base-email';

interface WwwContactNotificationEmailProps {
  name: string;
  email: string;
  company?: string;
  serviceLabel: string;
  message: string;
}

export default function WwwContactNotificationEmail({
  name,
  email,
  company,
  serviceLabel,
  message
}: WwwContactNotificationEmailProps) {
  return (
    <BaseEmail
      title="New message from example.com"
      preview={`New message from ${name}: ${serviceLabel}`}
    >
      <Text className="text-muted text-base m-0 mb-6">
        A new message was submitted through the contact form on example.com.
      </Text>

      <Section>
        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Name
        </Text>
        <Text className="text-foreground text-base m-0 mb-4">{name}</Text>

        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Email
        </Text>
        <Text className="text-foreground text-base m-0 mb-4">{email}</Text>

        {company && company.length > 0 && (
          <>
            <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
              Company
            </Text>
            <Text className="text-foreground text-base m-0 mb-4">
              {company}
            </Text>
          </>
        )}

        <Hr className="border-none border-t border-solid border-border my-6" />

        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Interested in
        </Text>
        <Text className="text-foreground text-base font-bold m-0 mb-4">
          {serviceLabel}
        </Text>

        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Message
        </Text>
        <Text className="text-foreground text-base m-0 mb-4 leading-relaxed whitespace-pre-wrap">
          {message}
        </Text>
      </Section>
    </BaseEmail>
  );
}

WwwContactNotificationEmail.PreviewProps = {
  name: 'Ana Ribeiro',
  email: 'ana@bakerysp.com',
  company: 'Padaria São Paulo',
  serviceLabel: 'Professional Sites',
  message:
    'Hi,\n\nWe run a family bakery in São Paulo and want a new website plus a weekly blog to bring in customers from the neighborhood. Can we chat this week?\n\nThanks,\nAna'
} satisfies WwwContactNotificationEmailProps;

export type { WwwContactNotificationEmailProps };
