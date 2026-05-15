import { NextResponse } from 'next/server';
import { listOrganizationMembers } from '@/packages/factory/users/services/user-organization-service';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const members = await listOrganizationMembers(id);
    return NextResponse.json(members);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to fetch organization members'
      },
      { status: 500 }
    );
  }
}
