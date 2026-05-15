import { type NextRequest, NextResponse } from 'next/server';
import {
  createUser,
  listUsers,
  type SortDirection,
  type UserSortField
} from '@/packages/factory/users/services/user-service';
import { createUserBodySchema } from '@/packages/factory/users/validators';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const page = Number(searchParams.get('page') ?? 1);
  const pageSize = Number(searchParams.get('pageSize') ?? 20);
  const sortBy = (searchParams.get('sortBy') ?? 'name') as UserSortField;
  const sortDirection = (searchParams.get('sortDirection') ??
    'asc') as SortDirection;
  const search = searchParams.get('search') ?? undefined;
  const organizationId = searchParams.get('organizationId') ?? undefined;

  const result = await listUsers({
    page,
    pageSize,
    sortBy,
    sortDirection,
    search,
    organizationId
  });

  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createUserBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const user = await createUser(parsed.data);

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('email already exists')
    ) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
