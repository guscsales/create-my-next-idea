import { count } from 'drizzle-orm';
import { db } from '@/packages/plugins/database/primary/client';
import { schema } from '@/packages/plugins/database/primary/schema-map';

let setupNotRequired = false;

export async function isSetupRequired(): Promise<boolean> {
  if (setupNotRequired) return false;

  const [{ total }] = await db.select({ total: count() }).from(schema.users);

  if (total > 0) {
    setupNotRequired = true;
    return false;
  }

  return true;
}

interface PerformSetupParams {
  name: string;
  email: string;
}

export async function performSetup({
  name,
  email
}: PerformSetupParams): Promise<void> {
  const required = await isSetupRequired();
  if (!required) {
    throw new Error('Setup has already been completed');
  }

  const userId = crypto.randomUUID();

  await db.insert(schema.users).values({
    id: userId,
    name,
    email,
    emailVerified: true,
    role: 'user',
    active: true
  });

  setupNotRequired = true;
}
