import { eq } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { cmniConfig } from '@/cmni-config';
import { captureSignupIntent } from '@/packages/factory/auth/signup-intent-service';
import { auth } from '@/packages/plugins/auth/auth';
import { db } from '@/packages/plugins/database/primary/client';
import { users } from '@/packages/plugins/database/primary/schemas/users';

const signupBodySchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  organizationName: z.string().trim().min(2),
  locale: z.enum(['en', 'pt']).optional(),
  callbackURL: z.string().optional(),
  password: z.string().min(8).optional()
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = signupBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }
  const { email, name, organizationName, locale, callbackURL, password } =
    parsed.data;

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: { code: 'email_already_in_use' } },
      { status: 409 }
    );
  }

  await captureSignupIntent(email, organizationName, locale ?? null);

  if (cmniConfig.loginType === 'emailAndPassword' && password) {
    await auth.api.signUpEmail({
      body: {
        email,
        name,
        password,
        callbackURL: callbackURL ?? '/admin'
      },
      headers: request.headers
    });

    return NextResponse.json({ status: true });
  }

  await auth.api.signInMagicLink({
    body: {
      email,
      name,
      callbackURL: callbackURL ?? '/admin'
    },
    headers: request.headers
  });

  return NextResponse.json({ status: true });
}
