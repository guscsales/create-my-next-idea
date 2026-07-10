import { Section, Text } from '@react-email/components';
import { BaseEmail } from '../base-email';
import { ButtonLink } from '../components/button-link';
import type { BillingEmailLocale } from './subscription-active';

interface SubscriptionCancelScheduledEmailProps {
  locale: BillingEmailLocale;
  planName: string;
  cancelAtLabel: string;
  manageUrl: string;
}

const COPY = {
  en: {
    title: 'Your Create My Next Idea subscription is scheduled to cancel',
    preview: 'Your subscription will end on the date below.',
    intro: (planName: string, date: string) =>
      `We received your cancellation request. Your ${planName} subscription will remain active until ${date}, after which it will be canceled.`,
    cta: 'Keep my subscription',
    fineprint:
      'Changed your mind? You can resume your subscription anytime before the end date — no charges, no interruption.'
  },
  pt: {
    title: 'Sua assinatura Create My Next Idea está agendada para cancelar',
    preview: 'Sua assinatura terminará na data abaixo.',
    intro: (planName: string, date: string) =>
      `Recebemos seu pedido de cancelamento. Seu plano ${planName} continua ativo até ${date}, quando será cancelado.`,
    cta: 'Manter minha assinatura',
    fineprint:
      'Mudou de ideia? Você pode retomar sua assinatura a qualquer momento antes da data — sem cobranças, sem interrupção.'
  }
} as const;

export default function SubscriptionCancelScheduledEmail({
  locale,
  planName,
  cancelAtLabel,
  manageUrl
}: SubscriptionCancelScheduledEmailProps) {
  const copy = COPY[locale];
  return (
    <BaseEmail title={copy.title} preview={copy.preview}>
      <Text className="text-foreground text-base m-0 mb-4">
        {copy.intro(planName, cancelAtLabel)}
      </Text>
      <Section className="mb-6">
        <ButtonLink href={manageUrl}>{copy.cta}</ButtonLink>
      </Section>
      <Text className="text-muted text-sm m-0 mb-4">{copy.fineprint}</Text>
    </BaseEmail>
  );
}

SubscriptionCancelScheduledEmail.PreviewProps = {
  locale: 'en',
  planName: 'Scale',
  cancelAtLabel: 'Jun 12, 2026',
  manageUrl: 'https://www.example.com/admin/billing'
} satisfies SubscriptionCancelScheduledEmailProps;

export type { SubscriptionCancelScheduledEmailProps };
