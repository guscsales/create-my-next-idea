import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { onboardBodySchema } from '@/packages/factory/admin/validators';
import { requireInternalApiKey } from '@/packages/factory/internal-api';
import { createOrganization } from '@/packages/factory/organizations/services/organization-service';
import { syncUserOrganizations } from '@/packages/factory/users/services/user-organization-service';
import { auth } from '@/packages/plugins/auth/auth';
import { db } from '@/packages/plugins/database/primary/client';
import { schema } from '@/packages/plugins/database/primary/schema-map';

export async function POST(request: Request) {
  const unauthorized = await requireInternalApiKey();
  if (unauthorized) return unauthorized;

  const body = await request.json();
  const parsed = onboardBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  const [existingOrg] = await db
    .select({ id: schema.organizations.id })
    .from(schema.organizations)
    .where(eq(schema.organizations.slug, 'default'))
    .limit(1);

  if (existingOrg) {
    return NextResponse.json(
      { error: 'Onboarding has already been completed' },
      { status: 409 }
    );
  }

  let userId: string;

  if (parsed.data.password) {
    const result = await auth.api.signUpEmail({
      body: {
        email: parsed.data.email,
        name: parsed.data.name,
        password: parsed.data.password
      },
      headers: request.headers
    });

    userId = result.user.id;

    await db
      .update(schema.users)
      .set({ role: 'admin', active: true, emailVerified: true })
      .where(eq(schema.users.id, userId));
  } else {
    userId = crypto.randomUUID();

    await db.insert(schema.users).values({
      id: userId,
      name: parsed.data.name,
      email: parsed.data.email,
      emailVerified: true,
      role: 'admin',
      active: true
    });
  }

  const organization = await createOrganization({
    name: 'Default',
    slug: 'default'
  });

  await syncUserOrganizations(userId, [organization.id]);

  return NextResponse.json(
    {
      user: {
        id: userId,
        name: parsed.data.name,
        email: parsed.data.email
      },
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug
      }
    },
    { status: 201 }
  );
}
