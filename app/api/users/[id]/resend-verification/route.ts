import { eq } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/packages/plugins/auth/auth';
import { db } from '@/packages/plugins/database/primary/client';
import { schema } from '@/packages/plugins/database/primary/schema-map';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const [user] = await db
    .select({
      email: schema.users.email,
      emailVerified: schema.users.emailVerified
    })
    .from(schema.users)
    .where(eq(schema.users.id, id))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  if (user.emailVerified) {
    return NextResponse.json(
      { error: 'Email is already verified' },
      { status: 400 }
    );
  }

  await auth.api.sendVerificationEmail({
    body: { email: user.email }
  });

  return NextResponse.json({ success: true });
}
