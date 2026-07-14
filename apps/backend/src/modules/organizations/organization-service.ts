import type { BusinessOffer } from '@repo/db/schemas';
import { encrypt } from '../../lib/encryption';
import { ConflictError, NotFoundError } from '../../lib/errors';
import { generateApiKey } from './naming';
import type {
  OrganizationRepository,
  OrganizationRow,
  OrganizationSortField,
  SortDirection
} from './organization-repository';

export type {
  OrganizationSortField,
  SortDirection
} from './organization-repository';

export interface ListOrganizationsParams {
  page?: number;
  pageSize?: number;
  sortBy?: OrganizationSortField;
  sortDirection?: SortDirection;
  search?: string;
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

export interface CreateOrganizationParams {
  name: string;
  slug: string;
  logo?: string;
  businessDescription?: string;
  businessOffers?: BusinessOffer[];
}

export interface UpdateOrganizationParams {
  name?: string;
  slug?: string;
  logo?: string | null;
  businessDescription?: string | null;
  businessOffers?: BusinessOffer[];
}

/**
 * Business logic for the Organizations module. Holds ALL business rules —
 * slug-uniqueness validation, `PaginatedResult` shaping, api-key regeneration,
 * and the credentials-vs-integrations invariant (secret keys are NEVER shaped
 * into an API response) — and delegates every query to the injected
 * `OrganizationRepository`. Contains NO HTTP/Elysia/auth concerns: it throws the
 * shared domain errors (`ConflictError` → 409, `NotFoundError` → 404) which the
 * global error handler maps.
 */
export class OrganizationService {
  constructor(private readonly repo: OrganizationRepository) {}

  async listOrganizations({
    page = 1,
    pageSize = 20,
    sortBy = 'name',
    sortDirection = 'asc',
    search
  }: ListOrganizationsParams = {}): Promise<PaginatedResult<OrganizationRow>> {
    const { rows, total } = await this.repo.list({
      page,
      pageSize,
      sortBy,
      sortDirection,
      search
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

  getOrganizationById(id: string): Promise<OrganizationRow | null> {
    return this.repo.findById(id);
  }

  getOrganizationByApiKey(apiKey: string): Promise<OrganizationRow | null> {
    return this.repo.findByApiKey(apiKey);
  }

  async createOrganization(
    params: CreateOrganizationParams
  ): Promise<OrganizationRow> {
    const existing = await this.repo.findBySlug(params.slug);
    if (existing) {
      throw new ConflictError('An organization with this slug already exists');
    }

    const id = crypto.randomUUID();
    const organization = await this.repo.insert({
      id,
      name: params.name,
      slug: params.slug,
      logo: params.logo ?? null,
      businessDescription: params.businessDescription ?? null,
      businessOffers: params.businessOffers ?? [],
      apiKey: generateApiKey()
    });

    // Initialize the organization's metadata bag (no-op for an empty entry set,
    // preserved from the legacy `createOrganization`).
    await this.repo.upsertMetadata(id, 'organization', {});

    return organization;
  }

  async updateOrganization(
    id: string,
    params: UpdateOrganizationParams
  ): Promise<OrganizationRow> {
    if (params.slug) {
      const existing = await this.repo.findBySlug(params.slug);
      if (existing && existing.id !== id) {
        throw new ConflictError(
          'An organization with this slug already exists'
        );
      }
    }

    const organization = await this.repo.update(id, params);
    if (!organization) {
      throw new NotFoundError('Organization not found');
    }
    return organization;
  }

  async deleteOrganization(id: string): Promise<void> {
    const organization = await this.repo.delete(id);
    if (!organization) {
      throw new NotFoundError('Organization not found');
    }
  }

  async regenerateApiKey(orgId: string): Promise<{ apiKey: string }> {
    const newKey = generateApiKey();
    const updated = await this.repo.setApiKey(orgId, newKey);
    if (!updated) {
      throw new NotFoundError('Organization not found');
    }
    return { apiKey: updated.apiKey! };
  }

  listAllOrganizations() {
    return this.repo.listAllOrganizations();
  }

  listOrganizationMembers(organizationId: string) {
    return this.repo.listMembers(organizationId);
  }

  /**
   * Session-backfill lookups consumed by the Better Auth `session.create.before`
   * hook (the fallback ORDER lives in the hook, mirroring the legacy config).
   */
  findUserForSessionBackfill(userId: string) {
    return this.repo.findUserForSessionBackfill(userId);
  }

  findFirstMembership(userId: string) {
    return this.repo.findFirstMembership(userId);
  }

  getOrganizationMetadata(id: string): Promise<Record<string, unknown>> {
    return this.repo.getMetadata(id, 'organization');
  }

  async upsertOrganizationMetadata(
    id: string,
    entries: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    await this.repo.upsertMetadata(id, 'organization', entries);
    return this.repo.getMetadata(id, 'organization');
  }

  /**
   * Stores organization metadata with every non-null value encrypted at rest
   * (AES-256-GCM, `ev:` prefix). This is the write path for private credentials
   * (Stripe secret keys, OAuth tokens, …) per the "Credentials vs Integrations"
   * contract — the values are only ever decrypted server-side and never shaped
   * back into an API response.
   */
  async upsertEncryptedOrganizationMetadata(
    id: string,
    entries: Record<string, unknown>
  ): Promise<void> {
    const encryptedEntries: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(entries)) {
      if (value === null || value === undefined) {
        encryptedEntries[key] = value;
      } else {
        const serialized =
          typeof value === 'string' ? value : JSON.stringify(value);
        encryptedEntries[key] = encrypt(serialized);
      }
    }
    await this.repo.upsertMetadata(id, 'organization', encryptedEntries);
  }
}
