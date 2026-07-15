import { type db, stripeEvents } from '@repo/db';
import { createLoggerClient } from '@repo/logger';
import { eq } from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

const logger = createLoggerClient('billing:stripe-event-repository');

/**
 * Idempotency ledger for processed Stripe webhook events. The `stripe_event`
 * primary key is the single source of truth for "did we already handle this
 * event". Ported from the `wasEventProcessed` / `recordProcessedStripeEvent`
 * helpers in the legacy `billing-state-service`.
 */
export class StripeEventRepository {
  constructor(private readonly db: Database) {}

  async exists(eventId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: stripeEvents.id })
      .from(stripeEvents)
      .where(eq(stripeEvents.id, eventId))
      .limit(1);
    return Boolean(row);
  }

  /**
   * Records an event id as processed. `onConflictDoNothing` on the PK makes this
   * safe to call for concurrent deliveries of the same event; failures are
   * swallowed (logged) so recording never breaks the webhook response.
   */
  async record(eventId: string, type: string): Promise<void> {
    try {
      await this.db
        .insert(stripeEvents)
        .values({ id: eventId, type })
        .onConflictDoNothing({ target: stripeEvents.id });
    } catch (error) {
      logger.warn('Failed to record stripe event', {
        eventId,
        type,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }
}
