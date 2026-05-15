import { NextResponse } from 'next/server';
import {
  getDefaultGlobalMetadata,
  upsertGlobalMetadata
} from '@/packages/factory/metadata/services/metadata-service';

export async function GET() {
  try {
    const metadata = await getDefaultGlobalMetadata();
    return NextResponse.json(metadata);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to fetch global metadata'
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const entries = body.entries;

    if (!entries || typeof entries !== 'object') {
      return NextResponse.json(
        { error: 'Invalid request body: entries object required' },
        { status: 400 }
      );
    }

    await upsertGlobalMetadata(entries);
    const updated = await getDefaultGlobalMetadata();
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to update global metadata'
      },
      { status: 500 }
    );
  }
}
