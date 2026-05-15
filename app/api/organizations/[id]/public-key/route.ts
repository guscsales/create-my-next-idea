import { type NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/packages/factory/core';
import { regenerateApiKey } from '@/packages/factory/organizations/services/organization-service';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const sessionResult = await requireSession(id);
  if (sessionResult instanceof NextResponse) return sessionResult;

  try {
    const result = await regenerateApiKey(id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
