import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { env } from '@/env';
import { requireSession } from '@/packages/plugins/auth/auth-guard';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import { createBillingPortalSession } from '@/packages/plugins/stripe';

const logger = createLoggerClient('stripe-portal-route');

const bodySchema = z.object({
  returnUrl: z.url().optional()
});

export async function POST(request: NextRequest) {
  const session = await requireSession('/admin');

  const json = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  const returnUrl =
    parsed.data.returnUrl ?? `${env.NEXT_PUBLIC_WEBSITE_URL}/admin/billing`;

  try {
    const result = await createBillingPortalSession({
      userId: session.user.id,
      returnUrl
    });
    return NextResponse.json(result);
  } catch (error) {
    logger.error('Failed to create portal session', {
      userId: session.user.id,
      error: error instanceof Error ? error.message : String(error)
    });
    return NextResponse.json({ error: 'portal_failed' }, { status: 500 });
  }
}
