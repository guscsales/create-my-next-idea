import { type NextRequest, NextResponse } from 'next/server';
import {
  deleteUser,
  updateUser
} from '@/packages/factory/users/services/user-service';
import { updateUserBodySchema } from '@/packages/factory/users/validators';
import { getSession } from '@/packages/plugins/auth/auth-service';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = updateUserBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const user = await updateUser(id, parsed.data);

    return NextResponse.json(user);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('email already exists')) {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      if (error.message.includes('not found')) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
    }
    throw error;
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();

  if (session && session?.user.id === id) {
    return NextResponse.json(
      { error: 'You cannot delete your own user' },
      { status: 403 }
    );
  }

  try {
    await deleteUser(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
