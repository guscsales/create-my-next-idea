import { requireAuth } from '@legacy/factory/core';
import { type NextRequest, NextResponse } from 'next/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const authResult = await requireAuth(id);
  if (authResult instanceof NextResponse) return authResult;

  return NextResponse.json({});
}
