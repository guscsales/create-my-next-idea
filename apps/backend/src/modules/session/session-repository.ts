// Value import used only in a `typeof` type query below — this is the injected
// Drizzle client's type. Importing the value keeps the client's lazy singleton
// untouched (no connection opens at import time).
import { type db, schema } from '@repo/db';
import { eq } from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

/**
 * Data-access layer for the Session module. Holds the single write the enriched
 * session performs: healing a stale session's `activeOrganizationId`. Every
 * READ needed to build the enriched session is delegated to the Organizations +
 * Billing services (they already own those queries), so this repository stays
 * intentionally tiny. The db client is injected (see `factory.ts`) so
 * integration tests can pass a real client.
 */
export class SessionRepository {
  constructor(private readonly db: Database) {}

  /**
   * Heals a stale session by persisting the resolved active organization id.
   * Ported verbatim from the legacy `bindSession` self-heal UPDATE
   * (`packages/plugins/auth/auth-service.ts`).
   */
  async setActiveOrganizationId(
    sessionId: string,
    organizationId: string
  ): Promise<void> {
    await this.db
      .update(schema.sessions)
      .set({ activeOrganizationId: organizationId })
      .where(eq(schema.sessions.id, sessionId));
  }
}
