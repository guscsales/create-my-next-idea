import { type NextRequest, NextResponse } from 'next/server';
import { setUserActive } from '@/packages/factory/users/services/user-service';
import { setUserActiveBodySchema } from '@/packages/factory/users/validators';
import { getSession } from '@/packages/plugins/auth/auth-service';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();

  if (session && session?.user.id === id) {
    return NextResponse.json(
      { error: 'You cannot deactivate your own user' },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = setUserActiveBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const user = await setUserActive(id, parsed.data.active);
    return NextResponse.json(user);
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
