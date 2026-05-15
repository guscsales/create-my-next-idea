import { pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

export const metadata = pgTable(
  'metadata',
  {
    key: text('key').notNull(),
    relationId: text('relation_id').notNull(),
    relationType: text('relation_type').notNull(),
    value: text('value'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow()
  },
  (table) => [primaryKey({ columns: [table.key, table.relationId] })]
);
