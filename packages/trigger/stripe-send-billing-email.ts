import { logger, task } from '@trigger.dev/sdk/v3';
import { format } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import { env } from '@/env';
import { getBillingRecipientForUser } from '@/packages/factory/billing/services/billing-recipient-service';
import { sendEmail } from '@/packages/plugins/email/send-email';
import SubscriptionActiveEmail from '@/packages/plugins/email/templates/billing-templates/subscription-active';
import SubscriptionCancelScheduledEmail from '@/packages/plugins/email/templates/billing-templates/subscription-cancel-scheduled';
import SubscriptionCanceledEmail from '@/packages/plugins/email/templates/billing-templates/subscription-canceled';
import SubscriptionFailedAuthEmail from '@/packages/plugins/email/templates/billing-templates/subscription-failed-auth';
import SubscriptionPastDueEmail from '@/packages/plugins/email/templates/billing-templates/subscription-past-due';
import TrialReminderEmail, {
  type TrialReminderStage
} from '@/packages/plugins/email/templates/billing-templates/trial-reminder';
import { createLoggerClient } from '@/packages/plugins/logger/logger';

const localLogger = createLoggerClient('stripe-send-billing-email');

export type BillingEmailKind =
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'cancel_scheduled'
  | 'failed_auth'
  | 'trial_d3'
  | 'trial_d1'
  | 'trial_ended';

export interface StripeSendBillingEmailPayload {
  userId: string;
  kind: BillingEmailKind;
  cancelAt?: string;
}

const SUBJECT_BY_KIND: Record<BillingEmailKind, { en: string; pt: string }> = {
  active: {
    en: 'Your Create My Next Idea plan is active',
    pt: 'Seu plano Create My Next Idea está ativo'
  },
  past_due: {
    en: 'Your Create My Next Idea payment failed',
    pt: 'Pagamento da Create My Next Idea não autorizado'
  },
  canceled: {
    en: 'Your Create My Next Idea subscription has been canceled',
    pt: 'Sua assinatura Create My Next Idea foi cancelada'
  },
  cancel_scheduled: {
    en: 'Your Create My Next Idea subscription is scheduled to cancel',
    pt: 'Sua assinatura Create My Next Idea está agendada para cancelar'
  },
  failed_auth: {
    en: 'Your card needs authorization',
    pt: 'Seu cartão precisa de autorização'
  },
  trial_d3: {
    en: 'Your Create My Next Idea trial ends in 3 days',
    pt: 'Seu teste da Create My Next Idea acaba em 3 dias'
  },
  trial_d1: {
    en: 'Your Create My Next Idea trial ends tomorrow',
    pt: 'Seu teste da Create My Next Idea acaba amanhã'
  },
  trial_ended: {
    en: 'Your Create My Next Idea trial has ended',
    pt: 'Seu teste da Create My Next Idea acabou'
  }
};

const TRIAL_KINDS: Record<string, TrialReminderStage> = {
  trial_d3: 'd3',
  trial_d1: 'd1',
  trial_ended: 'ended'
};

export const stripeSendBillingEmail = task({
  id: 'stripe-send-billing-email',
  maxDuration: 60,
  retry: { maxAttempts: 3 },
  run: async (payload: StripeSendBillingEmailPayload) => {
    const { userId, kind, cancelAt } = payload;
    logger.info('Sending billing email', { userId, kind });

    const recipient = await getBillingRecipientForUser(userId);
    if (!recipient) {
      localLogger.warn('No recipient found for user, skipping email', {
        userId,
        kind
      });
      return { status: 'skipped', reason: 'no_recipient' };
    }

    const manageUrl = `${env.NEXT_PUBLIC_WEBSITE_URL}/admin/billing`;
    const subject = SUBJECT_BY_KIND[kind][recipient.locale];
    const dateLocale = recipient.locale === 'pt' ? ptBR : enUS;

    const reactBody = (() => {
      switch (kind) {
        case 'active':
          return SubscriptionActiveEmail({
            locale: recipient.locale,
            planName: recipient.planName,
            manageUrl
          });
        case 'past_due':
          return SubscriptionPastDueEmail({
            locale: recipient.locale,
            planName: recipient.planName,
            manageUrl
          });
        case 'canceled':
          return SubscriptionCanceledEmail({
            locale: recipient.locale,
            planName: recipient.planName,
            manageUrl
          });
        case 'cancel_scheduled': {
          const cancelAtLabel = cancelAt
            ? format(new Date(cancelAt), 'PPP', { locale: dateLocale })
            : '';
          return SubscriptionCancelScheduledEmail({
            locale: recipient.locale,
            planName: recipient.planName,
            cancelAtLabel,
            manageUrl
          });
        }
        case 'failed_auth':
          return SubscriptionFailedAuthEmail({
            locale: recipient.locale,
            manageUrl
          });
        case 'trial_d3':
        case 'trial_d1':
        case 'trial_ended':
          return TrialReminderEmail({
            locale: recipient.locale,
            stage: TRIAL_KINDS[kind],
            manageUrl
          });
      }
    })();

    await sendEmail({
      to: recipient.email,
      subject,
      react: reactBody
    });

    localLogger.info('Billing email sent', {
      userId,
      kind,
      to: recipient.email,
      locale: recipient.locale
    });

    return { status: 'sent' };
  }
});
