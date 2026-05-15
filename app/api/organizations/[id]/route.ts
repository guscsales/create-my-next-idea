import { type NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/packages/factory/core';
import { getMetadataByRelation } from '@/packages/factory/metadata/services/metadata-service';
import {
  deleteOrganization,
  getOrganizationById,
  updateOrganization
} from '@/packages/factory/organizations/services/organization-service';
import { updateOrganizationBodySchema } from '@/packages/factory/organizations/validators';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const auth = await requireAuth(id);
  if (auth instanceof NextResponse) return auth;

  const [organization, metadata] = await Promise.all([
    getOrganizationById(id),
    getMetadataByRelation(id, 'organization')
  ]);

  if (!organization) {
    return NextResponse.json(
      { error: 'Organization not found' },
      { status: 404 }
    );
  }

  const { apiKey: _, ...orgData } = organization;

  return NextResponse.json({
    ...orgData,
    metadata
  });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = updateOrganizationBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const organization = await updateOrganization(id, parsed.data);

    return NextResponse.json(organization);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('slug already exists')) {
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

  try {
    await deleteOrganization(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
