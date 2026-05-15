import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LANGUAGE_CODES } from '@/packages/factory/languages';
import {
  getUserMetadata,
  upsertUserLocale
} from '@/packages/factory/metadata/services/user-metadata-service';
import { auth } from '@/packages/plugins/auth/auth';
import {
  formatCookieValue,
  getLocaleCookieKey,
  i18nConfig
} from '@/packages/plugins/i18n';

const updateAccountMetadataSchema = z.object({
  locale: z.enum(LANGUAGE_CODES as [string, ...string[]])
});

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const metadata = await getUserMetadata(session.user.id);
    return NextResponse.json(metadata);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to fetch account metadata'
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: [{ message: 'Invalid JSON body', path: [] }] },
      { status: 400 }
    );
  }

  const parsed = updateAccountMetadataSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const locale = parsed.data.locale as (typeof LANGUAGE_CODES)[number];
    await upsertUserLocale(session.user.id, locale);

    const cookieStore = await cookies();
    cookieStore.set(
      getLocaleCookieKey('admin'),
      formatCookieValue('manual', locale),
      i18nConfig.cookieSettings
    );

    const updated = await getUserMetadata(session.user.id);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Failed to update account metadata'
      },
      { status: 500 }
    );
  }
}
