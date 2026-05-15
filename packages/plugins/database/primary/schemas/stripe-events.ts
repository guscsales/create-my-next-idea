import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const stripeEvents = pgTable(
  'stripe_event',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true })
      .notNull()
      .defaultNow()
  },
  (table) => [index('stripe_event_received_at_idx').on(table.receivedAt)]
);
