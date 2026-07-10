import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const signupIntents = pgTable('signup_intent', {
  email: text('email').primaryKey(),
  organizationName: text('organization_name').notNull(),
  locale: text('locale'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow()
});
