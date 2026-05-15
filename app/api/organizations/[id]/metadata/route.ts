import { NextResponse } from 'next/server';
import {
  getMetadataByRelation,
  upsertMetadata
} from '@/packages/factory/metadata/services/metadata-service';
import { upsertMetadataBodySchema } from '@/packages/factory/metadata/validators';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const metadata = await getMetadataByRelation(id, 'organization');
    return NextResponse.json(metadata);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to fetch metadata'
      },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = await request.json();
    const parsed = upsertMetadataBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
    }

    await upsertMetadata(id, 'organization', parsed.data.entries);
    const updated = await getMetadataByRelation(id, 'organization');
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to update metadata'
      },
      { status: 500 }
    );
  }
}
