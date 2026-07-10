import { Section, Text } from '@react-email/components';
import { BaseEmail } from '../base-email';
import { ButtonLink } from '../components/button-link';

interface ResetPasswordEmailProps {
  resetUrl: string;
  userName: string;
}

export default function ResetPasswordEmail({
  resetUrl,
  userName
}: ResetPasswordEmailProps) {
  return (
    <BaseEmail
      title="Reset your password"
      preview="Reset your password for Create My Next Idea"
    >
      <Text className="text-foreground text-base m-0 mb-4">
        Hi {userName}, we received a request to reset your password.
      </Text>

      <Section className="mb-6">
        <ButtonLink href={resetUrl}>Reset Password</ButtonLink>
      </Section>

      <Text className="text-muted text-sm m-0 mb-4">
        This link expires in 1 hour. If you didn&apos;t request a password
        reset, you can safely ignore this email.
      </Text>
    </BaseEmail>
  );
}

ResetPasswordEmail.PreviewProps = {
  resetUrl: 'https://example.com/auth/reset-password?token=abc123',
  userName: 'John'
} satisfies ResetPasswordEmailProps;

export type { ResetPasswordEmailProps };
