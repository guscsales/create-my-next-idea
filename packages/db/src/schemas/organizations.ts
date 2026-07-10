import { jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export type BusinessOffer = {
  name: string;
  description: string;
  link?: string;
};

export const organizations = pgTable('organization', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  logo: text('logo'),
  businessDescription: text('business_description'),
  businessOffers: jsonb('business_offers')
    .$type<BusinessOffer[]>()
    .notNull()
    .default([]),
  apiKey: text('api_key').unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
});
