import { NextResponse } from 'next/server';
import {
  isSetupRequired,
  performSetup
} from '@/packages/factory/setup/services/setup-service';
import { setupBodySchema } from '@/packages/factory/setup/validators';

export async function GET() {
  const setupRequired = await isSetupRequired();
  return NextResponse.json({ setupRequired });
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = setupBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    await performSetup({
      name: parsed.data.name,
      email: parsed.data.email
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('already been completed')
    ) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
