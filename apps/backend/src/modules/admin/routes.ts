import { onboardBodySchema, setupBodySchema } from '@repo/contracts';
import { Elysia } from 'elysia';
import { env } from '../../../env';
import { ConflictError, UnauthorizedError } from '../../lib/errors';
import { auth } from '../auth/auth';
// Import the sibling module factories directly (not their `index` barrels) to
// avoid an Elysia route <-> route import cycle — the same approach `auth.ts`
// takes for `../organizations/factory`.
import { getOrganizationService } from '../organizations/factory';
import { getUserService } from '../users/factory';
import { getSetupService } from './factory';

/**
 * Admin module routes — a 1:1 port of `apps/web-app/app/api/admin/setup` and
 * `apps/web-app/app/api/admin/onboard`.
 *
 * Thin handlers: parse/validate with `@repo/contracts` Zod schemas
 * (`schema.parse(body)` → `ZodError` → the global handler returns the FULL
 * issues array). The setup/onboard "already completed" responses are
 * hand-crafted 409s that preserve the legacy message strings verbatim (a
 * deliberate departure from the generic `{ error: 'conflict' }` mapping, like
 * the users module's already-verified 400). The onboard route keeps the
 * auth-only concerns here: the `internal-api-key` guard and the Better Auth
 * `signUpEmail` call, orchestrating the org + membership services exactly as the
 * legacy route did.
 */
export const adminRoutes = new Elysia()
  .get('/api/admin/setup', async () => {
    const setupRequired = await getSetupService().isSetupRequired();
    return { setupRequired };
  })
  .post(
    '/api/admin/setup',
    async ({ body, set }) => {
      const parsed = setupBodySchema.parse(body);

      try {
        await getSetupService().performSetup(parsed);
      } catch (error) {
        if (error instanceof ConflictError) {
          set.status = 409;
          return { error: error.message };
        }
        throw error;
      }

      set.status = 201;
      return { success: true };
    },
    { parse: 'json' }
  )
  .post(
    '/api/admin/onboard',
    async ({ request, body, set }) => {
      // internal-api-key guard (auth concern → route only). Backend convention
      // returns `{ error: 'unauthorized' }`; the legacy route returned
      // `{ error: 'Unauthorized' }` (same 401 status).
      const apiKey = request.headers.get('internal-api-key');
      if (!apiKey || apiKey !== env.INTERNAL_API_KEY) {
        throw new UnauthorizedError();
      }

      const parsed = onboardBodySchema.parse(body);

      const setupService = getSetupService();
      if (await setupService.isOnboardingCompleted()) {
        set.status = 409;
        return { error: 'Onboarding has already been completed' };
      }

      let userId: string;
      if (parsed.password) {
        const result = await auth.api.signUpEmail({
          body: {
            email: parsed.email,
            name: parsed.name,
            password: parsed.password
          },
          headers: request.headers
        });
        userId = result.user.id;
        await setupService.promoteUserToAdmin(userId);
      } else {
        userId = await setupService.createAdminUser({
          name: parsed.name,
          email: parsed.email
        });
      }

      const organization = await getOrganizationService().createOrganization({
        name: 'Default',
        slug: 'default'
      });

      await getUserService().syncUserOrganizations(userId, [organization.id]);

      set.status = 201;
      return {
        user: {
          id: userId,
          name: parsed.name,
          email: parsed.email
        },
        organization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug
        }
      };
    },
    { parse: 'json' }
  );
