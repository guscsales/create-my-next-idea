import { type NextRequest, NextResponse } from 'next/server';
import {
  setUserActiveOrganization,
  UserNotAMemberOfOrganizationError
} from '@/packages/factory/users/services/user-organization-service';
import { setUserActiveOrganizationBodySchema } from '@/packages/factory/users/validators';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = setUserActiveOrganizationBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    await setUserActiveOrganization(id, parsed.data.organizationId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof UserNotAMemberOfOrganizationError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
