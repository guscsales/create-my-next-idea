import { db, schema } from '@repo/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { SignupIntentService } from '../signup-intent-service';

const service = new SignupIntentService();

async function resetDb() {
  await db.delete(schema.signupIntents).catch(() => {});
  await db.delete(schema.users);
}

beforeEach(resetDb);
afterAll(resetDb);

describe('SignupIntentService (real DB)', () => {
  it('captures an intent and reads it back', async () => {
    await service.captureIntent('a@example.com', 'Acme Inc', 'pt');

    const [row] = await db
      .select()
      .from(schema.signupIntents)
      .where(eq(schema.signupIntents.email, 'a@example.com'));
    expect(row.organizationName).toBe('Acme Inc');
    expect(row.locale).toBe('pt');
  });

  it('upserts on a repeated capture for the same email', async () => {
    await service.captureIntent('b@example.com', 'First Name', null);
    await service.captureIntent('b@example.com', 'Second Name', 'en');

    const rows = await db
      .select()
      .from(schema.signupIntents)
      .where(eq(schema.signupIntents.email, 'b@example.com'));
    expect(rows).toHaveLength(1);
    expect(rows[0].organizationName).toBe('Second Name');
    expect(rows[0].locale).toBe('en');
  });

  it('consumes an intent (deletes + returns it) and normalizes the locale', async () => {
    await service.captureIntent('c@example.com', 'Consumed Org', 'en');

    const consumed = await service.consumeIntent('c@example.com');
    expect(consumed).toEqual({
      organizationName: 'Consumed Org',
      locale: 'en'
    });

    const rows = await db
      .select()
      .from(schema.signupIntents)
      .where(eq(schema.signupIntents.email, 'c@example.com'));
    expect(rows).toHaveLength(0);
  });

  it('normalizes an unknown persisted locale to null on consume', async () => {
    await db.insert(schema.signupIntents).values({
      email: 'd@example.com',
      organizationName: 'Org',
      locale: 'zz'
    });

    const consumed = await service.consumeIntent('d@example.com');
    expect(consumed).toEqual({ organizationName: 'Org', locale: null });
  });

  it('returns null when consuming a non-existent intent', async () => {
    expect(await service.consumeIntent('missing@example.com')).toBeNull();
  });

  it('reports email existence against the users table', async () => {
    expect(await service.emailExists('nobody@example.com')).toBe(false);

    await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      name: 'Existing',
      email: 'existing@example.com',
      emailVerified: false
    });
    expect(await service.emailExists('existing@example.com')).toBe(true);
  });
});
