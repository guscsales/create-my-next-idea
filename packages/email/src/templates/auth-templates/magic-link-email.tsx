import { Section, Text } from '@react-email/components';
import { BaseEmail } from '../base-email';
import { ButtonLink } from '../components/button-link';

interface MagicLinkEmailProps {
  magicLinkUrl: string;
}

export default function MagicLinkEmail({ magicLinkUrl }: MagicLinkEmailProps) {
  return (
    <BaseEmail
      title="Sign in to Create My Next Idea"
      preview="Your sign-in link for Create My Next Idea"
    >
      <Text className="text-foreground text-base m-0 mb-4">
        Click the button below to sign in to your account.
      </Text>

      <Section className="mb-6">
        <ButtonLink href={magicLinkUrl}>
          Sign in to Create My Next Idea
        </ButtonLink>
      </Section>

      <Text className="text-muted text-sm m-0 mb-4">
        This link expires in 5 minutes. If you didn&apos;t request this link,
        you can safely ignore this email.
      </Text>
    </BaseEmail>
  );
}

MagicLinkEmail.PreviewProps = {
  magicLinkUrl: 'https://example.com/auth/magic-link/verify?token=abc123'
} satisfies MagicLinkEmailProps;

export type { MagicLinkEmailProps };
