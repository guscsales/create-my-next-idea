import { type NextRequest, NextResponse } from 'next/server';
import {
  listUserOrganizations,
  syncUserOrganizations
} from '@/packages/factory/users/services/user-organization-service';
import { syncUserOrganizationsBodySchema } from '@/packages/factory/users/validators';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const memberships = await listUserOrganizations(id);

  return NextResponse.json(memberships);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = syncUserOrganizationsBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const memberships = await syncUserOrganizations(
      id,
      parsed.data.organizationIds
    );
    return NextResponse.json(memberships);
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
