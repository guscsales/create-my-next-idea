import { type NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { dispatchBillingEmailsFromSync } from '@/packages/factory/billing/services/billing-email-dispatcher';
import {
  applyInvoicePaymentFailed,
  applySubscriptionDeleted,
  findUserIdByStripeCustomer,
  recordProcessedStripeEvent,
  syncSubscriptionToOrg,
  wasEventProcessed
} from '@/packages/factory/billing/services/billing-state-service';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import {
  StripeSignatureVerificationError,
  verifyAndParse
} from '@/packages/plugins/stripe';
import type { stripeSendBillingEmail } from '@/packages/trigger/stripe-send-billing-email';
import { triggerTask } from '@/packages/trigger/utils';

const logger = createLoggerClient('stripe-webhook-route');

interface ErrorWithStatus {
  status?: number;
  code?: string;
  message?: string;
}

function describeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const e = error as Error & ErrorWithStatus;
    return {
      name: e.name,
      message: e.message,
      status: e.status,
      code: e.code,
      stack: e.stack?.split('\n').slice(0, 4).join('\n')
    };
  }
  return { value: String(error) };
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get('stripe-signature');

  let event: Stripe.Event;
  try {
    event = verifyAndParse({ rawBody, signature });
  } catch (error) {
    if (error instanceof StripeSignatureVerificationError) {
      logger.warn('Stripe webhook signature failed', describeError(error));
      return NextResponse.json({ error: 'invalid_signature' }, { status: 400 });
    }
    logger.error(
      'Stripe webhook parse failed (non-signature)',
      describeError(error)
    );
    return NextResponse.json({ error: 'parse_failed' }, { status: 400 });
  }

  if (await wasEventProcessed(event.id)) {
    return NextResponse.json({ received: true, status: 'duplicate' });
  }

  try {
    await processStripeEvent(event);
    await recordProcessedStripeEvent(event.id, event.type);
  } catch (error) {
    logger.error('Failed to process Stripe event', {
      eventId: event.id,
      eventType: event.type,
      ...describeError(error)
    });
    return NextResponse.json(
      { error: 'process_failed', eventId: event.id },
      { status: 500 }
    );
  }

  logger.info('Stripe webhook processed', {
    eventId: event.id,
    eventType: event.type
  });

  return NextResponse.json({ received: true });
}

async function processStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      const result = await syncSubscriptionToOrg(subscription);
      if (!result) return;
      await dispatchBillingEmailsFromSync(result, {
        eventId: event.id,
        subscription
      });
      return;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const result = await applySubscriptionDeleted(subscription);
      if (!result) return;
      await triggerTask<typeof stripeSendBillingEmail>(
        'stripe-send-billing-email',
        { userId: result.userId, kind: 'canceled' },
        {
          context: {
            userId: result.userId,
            kind: 'canceled',
            eventId: event.id
          }
        }
      );
      return;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const result = await applyInvoicePaymentFailed(invoice);
      if (!result) return;
      await triggerTask<typeof stripeSendBillingEmail>(
        'stripe-send-billing-email',
        { userId: result.userId, kind: 'past_due' },
        {
          context: {
            userId: result.userId,
            kind: 'past_due',
            eventId: event.id
          }
        }
      );
      return;
    }

    case 'invoice.payment_succeeded':
      // Subscription.updated carries the actual status flip — no-op here.
      return;

    case 'charge.failed': {
      const charge = event.data.object as Stripe.Charge;
      const code = charge.failure_code ?? charge.outcome?.reason ?? '';
      if (
        code !== 'authentication_required' &&
        code !== 'card_declined' &&
        code !== 'try_again_later'
      ) {
        return;
      }
      const customerId =
        typeof charge.customer === 'string'
          ? charge.customer
          : charge.customer?.id;
      if (!customerId) return;
      const userId = await findUserIdByStripeCustomer(customerId);
      if (!userId) return;
      await triggerTask<typeof stripeSendBillingEmail>(
        'stripe-send-billing-email',
        { userId, kind: 'failed_auth' },
        { context: { userId, kind: 'failed_auth', eventId: event.id } }
      );
      return;
    }

    default:
      logger.info('Unhandled Stripe event, recorded only', {
        eventId: event.id,
        type: event.type
      });
  }
}
