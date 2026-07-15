import { db } from '@repo/db';
// Import the sibling module factories directly (not their `index` barrels) to
// avoid an Elysia route <-> route import cycle — the same approach `auth.ts` and
// `admin/routes.ts` take for `../organizations/factory`.
import { getSubscriptionService } from '../billing/factory';
import { getOrganizationService } from '../organizations/factory';
import { SessionRepository } from './session-repository';
import { SessionService } from './session-service';

let sessionRepository: SessionRepository | undefined;
let sessionService: SessionService | undefined;

function _getSessionRepository(): SessionRepository {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-14)
  return (sessionRepository ??= new SessionRepository(db));
}

/**
 * Singleton `SessionService` — enriches the raw Better Auth session with the
 * computed `user.initials`, the billing-facing `organization` shape, and the
 * `role`. Reuses the shared Organizations + Billing service singletons for its
 * reads and owns the tiny `SessionRepository` for the stale-session heal.
 */
export function getSessionService(): SessionService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-14)
  return (sessionService ??= new SessionService(
    getOrganizationService(),
    getSubscriptionService(),
    _getSessionRepository()
  ));
}
