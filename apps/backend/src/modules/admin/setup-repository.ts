// Value import used only in a `typeof` type query below — this is the injected
// Drizzle client's type. Importing the value keeps the client's lazy singleton
// untouched (no connection opens at import time).
import { type db, schema } from '@repo/db';
import { count, eq } from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

export interface InsertSetupUserValues {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
}

/**
 * Data-access layer for the Admin (setup + onboard) module. Every Drizzle query
 * lives here so `SetupService` stays library-agnostic. Holds ZERO business
 * rules — the setup-required cache flag and the onboard orchestration belong to
 * the service / route. The db client is injected (see `factory.ts`) so
 * integration tests can pass a real client.
 */
export class SetupRepository {
  constructor(private readonly db: Database) {}

  /** Total user rows — the signal `isSetupRequired` reads. */
  async countUsers(): Promise<number> {
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(schema.users);
    return total;
  }

  /**
   * Inserts a fully-provisioned (email-verified, active) user. Used by both the
   * first-run setup (role `user`) and the onboard flow's no-password branch
   * (role `admin`).
   */
  async insertUser(values: InsertSetupUserValues): Promise<void> {
    await this.db.insert(schema.users).values({
      id: values.id,
      name: values.name,
      email: values.email,
      emailVerified: true,
      role: values.role,
      active: true
    });
  }

  /**
   * Promotes an existing (Better Auth-created) user to an active, verified
   * admin. Used by the onboard flow's password branch after `signUpEmail`.
   */
  async promoteUserToAdmin(id: string): Promise<void> {
    await this.db
      .update(schema.users)
      .set({ role: 'admin', active: true, emailVerified: true })
      .where(eq(schema.users.id, id));
  }

  /** First organization id matching a slug, or undefined. */
  async findOrganizationBySlug(
    slug: string
  ): Promise<{ id: string } | undefined> {
    const [existing] = await this.db
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.slug, slug))
      .limit(1);
    return existing;
  }
}
