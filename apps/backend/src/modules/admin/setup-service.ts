import { ConflictError } from '../../lib/errors';
import type { SetupRepository } from './setup-repository';

export interface PerformSetupParams {
  name: string;
  email: string;
}

/**
 * Business logic for the Admin module (first-run setup + onboard). Delegates
 * every query to the injected `SetupRepository` and contains NO HTTP/Elysia/auth
 * concerns — the internal-api-key check, the Better Auth `signUpEmail` call, and
 * the cross-module org/membership orchestration live in the route (mirroring the
 * legacy route). Setup-completion is raised as `ConflictError` → 409.
 *
 * Ported 1:1 from `packages/factory/setup/services/setup-service.ts`; the
 * module-level `setupNotRequired` cache flag becomes a per-instance field (the
 * singleton in `factory.ts` preserves the same once-true-forever caching).
 */
export class SetupService {
  private setupNotRequired = false;

  constructor(private readonly repo: SetupRepository) {}

  /**
   * Whether first-run setup is still required (no users exist yet). Caches a
   * negative result so subsequent calls short-circuit (semantics preserved from
   * the legacy module-level flag). `proxy.ts` consumes this via
   * `GET /api/admin/setup` in T15.
   */
  async isSetupRequired(): Promise<boolean> {
    if (this.setupNotRequired) return false;

    const total = await this.repo.countUsers();
    if (total > 0) {
      this.setupNotRequired = true;
      return false;
    }

    return true;
  }

  /**
   * Provisions the first (non-admin, verified, active) user. Throws
   * `ConflictError` when setup has already been completed.
   */
  async performSetup({ name, email }: PerformSetupParams): Promise<void> {
    const required = await this.isSetupRequired();
    if (!required) {
      throw new ConflictError('Setup has already been completed');
    }

    await this.repo.insertUser({
      id: crypto.randomUUID(),
      name,
      email,
      role: 'user'
    });

    this.setupNotRequired = true;
  }

  /** Whether onboarding is done (the `default` organization already exists). */
  async isOnboardingCompleted(): Promise<boolean> {
    const existing = await this.repo.findOrganizationBySlug('default');
    return existing !== undefined;
  }

  /** Creates a verified, active admin user directly; returns the new id. */
  async createAdminUser({ name, email }: PerformSetupParams): Promise<string> {
    const userId = crypto.randomUUID();
    await this.repo.insertUser({ id: userId, name, email, role: 'admin' });
    return userId;
  }

  /** Promotes an existing user to a verified, active admin. */
  async promoteUserToAdmin(userId: string): Promise<void> {
    await this.repo.promoteUserToAdmin(userId);
  }
}
