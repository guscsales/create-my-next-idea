import { type NextRequest, NextResponse } from 'next/server';
import {
  createOrganization,
  listOrganizations,
  type OrganizationSortField,
  type SortDirection
} from '@/packages/factory/organizations/services/organization-service';
import { createOrganizationBodySchema } from '@/packages/factory/organizations/validators';
import { listAllOrganizations } from '@/packages/factory/users/services/user-organization-service';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  if (searchParams.get('all') === 'true') {
    const organizations = await listAllOrganizations();
    return NextResponse.json(organizations);
  }

  const page = Number(searchParams.get('page') ?? 1);
  const pageSize = Number(searchParams.get('pageSize') ?? 20);
  const sortBy = (searchParams.get('sortBy') ??
    'name') as OrganizationSortField;
  const sortDirection = (searchParams.get('sortDirection') ??
    'asc') as SortDirection;
  const search = searchParams.get('search') ?? undefined;

  const result = await listOrganizations({
    page,
    pageSize,
    sortBy,
    sortDirection,
    search
  });

  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createOrganizationBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  try {
    const organization = await createOrganization(parsed.data);

    return NextResponse.json(organization, { status: 201 });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('slug already exists')
    ) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
