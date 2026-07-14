import { ConflictError, NotFoundError } from '../../lib/errors';
import type {
  SortDirection,
  UserListRow,
  UserRepository,
  UserSortField
} from './user-repository';

export type { SortDirection, UserSortField } from './user-repository';

export interface ListUsersParams {
  page?: number;
  pageSize?: number;
  sortBy?: UserSortField;
  sortDirection?: SortDirection;
  search?: string;
  organizationId?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateUserParams {
  name: string;
  email: string;
  image?: string;
}

export interface UpdateUserParams {
  name?: string;
  email?: string;
  image?: string | null;
  role?: 'admin' | 'user';
}

/**
 * Business logic for the Users module. Holds ALL business rules —
 * unique-email validation, `PaginatedResult` shaping, and diff-based
 * organization sync — and delegates every query to the injected
 * `UserRepository`. Contains NO HTTP/Elysia/auth concerns: it throws the shared
 * domain errors (`ConflictError` / `NotFoundError`) which the global error
 * handler maps to 409 / 404.
 */
export class UserService {
  constructor(private readonly repo: UserRepository) {}

  async listUsers({
    page = 1,
    pageSize = 20,
    sortBy = 'name',
    sortDirection = 'asc',
    search,
    organizationId
  }: ListUsersParams = {}): Promise<PaginatedResult<UserListRow>> {
    const { rows, total } = await this.repo.list({
      page,
      pageSize,
      sortBy,
      sortDirection,
      search,
      organizationId
    });

    return {
      data: rows,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  }

  async createUser(params: CreateUserParams) {
    const existing = await this.repo.findByEmail(params.email);
    if (existing) {
      throw new ConflictError('A user with this email already exists');
    }

    return this.repo.insert({
      id: crypto.randomUUID(),
      name: params.name,
      email: params.email,
      image: params.image ?? null
    });
  }

  async updateUser(id: string, params: UpdateUserParams) {
    if (params.email) {
      const existing = await this.repo.findByEmail(params.email);
      if (existing && existing.id !== id) {
        throw new ConflictError('A user with this email already exists');
      }
    }

    const user = await this.repo.update(id, params);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    const user = await this.repo.delete(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }
  }

  async setActive(id: string, active: boolean) {
    const user = await this.repo.setActive(id, active);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return user;
  }

  listUserOrganizations(userId: string) {
    return this.repo.listOrganizations(userId);
  }

  /**
   * Diff-based membership sync: adds organizations the user isn't yet a member
   * of and removes memberships not in the target set, then returns the updated
   * membership list. Semantics preserved verbatim from the legacy service.
   */
  async syncUserOrganizations(userId: string, organizationIds: string[]) {
    const currentMemberships = await this.repo.currentMemberships(userId);
    const currentOrgIds = currentMemberships.map((m) => m.organizationId);

    const toAdd = organizationIds.filter((id) => !currentOrgIds.includes(id));
    const toRemove = currentMemberships.filter(
      (m) => !organizationIds.includes(m.organizationId)
    );

    await this.repo.removeMemberships(toRemove.map((m) => m.id));
    await this.repo.addMemberships(
      toAdd.map((orgId) => ({
        id: crypto.randomUUID(),
        organizationId: orgId,
        userId,
        role: 'member'
      }))
    );

    return this.repo.listOrganizations(userId);
  }

  /**
   * Sets the user's active organization. Requires membership when an org id is
   * given (raises `ConflictError` → 409, mirroring the legacy
   * `UserNotAMemberOfOrganizationError`). Raises `NotFoundError` → 404 when the
   * user does not exist. Passing `null` clears the preference.
   */
  async setActiveOrganization(
    userId: string,
    organizationId: string | null
  ): Promise<void> {
    if (organizationId) {
      const membership = await this.repo.findMembership(userId, organizationId);
      if (!membership) {
        throw new ConflictError(
          `User ${userId} is not a member of organization ${organizationId}`
        );
      }
    }

    const { userUpdated } = await this.repo.setActiveOrganizationTx(
      userId,
      organizationId
    );
    if (!userUpdated) {
      throw new NotFoundError('User not found');
    }
  }

  /**
   * Validates that the user exists (`NotFoundError` → 404) and returns their
   * verification status. Sending the email itself is a Better Auth concern and
   * stays in the route (keeping this service auth/library-agnostic); the route
   * returns 400 when `emailVerified` is already true.
   */
  async resendVerification(
    id: string
  ): Promise<{ email: string; emailVerified: boolean }> {
    const info = await this.repo.findVerificationInfoById(id);
    if (!info) {
      throw new NotFoundError('User not found');
    }
    return info;
  }

  listAllOrganizations() {
    return this.repo.listAllOrganizations();
  }
}
