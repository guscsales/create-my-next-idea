import { createLoggerClient } from '@repo/logger';
import { Elysia, ValidationError } from 'elysia';
import { ZodError } from 'zod';
import {
  ConflictError,
  ForbiddenError,
  LimitReachedError,
  NotFoundError,
  UnauthorizedError
} from './errors';

const logger = createLoggerClient('backend:error-handler');

/**
 * Shared Elysia error-mapping plugin. `.use(errorHandler)` on any instance to
 * translate thrown domain errors + validation failures into the app's JSON
 * error contract. Registered as a global lifecycle hook so it also catches
 * errors thrown by routes on the parent instance.
 */
export const errorHandler = new Elysia({ name: 'error-handler' }).onError(
  { as: 'global' },
  ({ code, error, set }) => {
    if (error instanceof UnauthorizedError) {
      set.status = 401;
      return { error: 'unauthorized' };
    }

    if (error instanceof ForbiddenError) {
      set.status = 403;
      return { error: 'forbidden' };
    }

    if (error instanceof LimitReachedError) {
      set.status = 402;
      return {
        code: error.code,
        key: error.key,
        planId: error.planId,
        limit: error.limit,
        used: error.used
      };
    }

    if (error instanceof NotFoundError) {
      set.status = 404;
      return { error: 'not_found' };
    }

    if (error instanceof ConflictError) {
      set.status = 409;
      return { error: 'conflict' };
    }

    // Manual `schema.parse()` in a route surfaces the raw Zod issues — return
    // the full array (each issue carries `message` + `path`), matching the
    // codebase convention of always exposing `parsed.error.issues`.
    if (error instanceof ZodError) {
      set.status = 400;
      return { error: error.issues };
    }

    // Elysia's native schema validation (a Zod schema on `body`/`query`/...)
    // throws a ValidationError. `all` maps the Standard Schema issues to
    // objects that likewise carry `message` + `path`.
    if (code === 'VALIDATION' || error instanceof ValidationError) {
      set.status = 400;
      return { error: (error as ValidationError).all };
    }

    // Unmatched routes (Elysia's built-in NotFoundError, code NOT_FOUND).
    if (code === 'NOT_FOUND') {
      set.status = 404;
      return { error: 'not_found' };
    }

    set.status = 500;
    logger.error('Unhandled error', {
      code,
      message: error instanceof Error ? error.message : String(error)
    });
    return { error: 'internal_error' };
  }
);
