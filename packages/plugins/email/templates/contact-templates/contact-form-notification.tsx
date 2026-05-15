import { Hr, Section, Text } from '@react-email/components';
import { BaseEmail } from '../base-email';

interface ContactFormNotificationEmailProps {
  organizationName: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  subject: string;
  message: string;
}

export default function ContactFormNotificationEmail({
  organizationName,
  fullName,
  phoneNumber,
  email,
  subject,
  message
}: ContactFormNotificationEmailProps) {
  return (
    <BaseEmail
      title="New Contact Form Submission"
      preview={`New message from ${fullName}: ${subject}`}
    >
      <Text className="text-muted text-sm m-0 mb-4">{organizationName}</Text>
      <Text className="text-muted text-base m-0 mb-6">
        A new contact form submission was received.
      </Text>

      <Section>
        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Name
        </Text>
        <Text className="text-foreground text-base m-0 mb-4">{fullName}</Text>

        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Email
        </Text>
        <Text className="text-foreground text-base m-0 mb-4">{email}</Text>

        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Phone
        </Text>
        <Text className="text-foreground text-base m-0 mb-4">
          {phoneNumber}
        </Text>

        <Hr className="border-none border-t border-solid border-border my-6" />

        <Text className="text-muted text-xs m-0 mb-0.5 uppercase tracking-wide">
          Subject
        </Text>
        <Text className="text-foreground text-base font-bold m-0 mb-4">
          {subject}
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

ContactFormNotificationEmail.PreviewProps = {
  organizationName: 'Create My Next Idea',
  fullName: 'John Doe',
  phoneNumber: '+1 (555) 123-4567',
  email: 'john@example.com',
  subject: 'Partnership Inquiry',
  message:
    'Hi there,\n\nI would like to discuss a potential partnership opportunity. We are a technology company looking to integrate your services into our platform.\n\nPlease let me know a good time to chat.\n\nBest regards,\nJohn'
} satisfies ContactFormNotificationEmailProps;

export type { ContactFormNotificationEmailProps };
