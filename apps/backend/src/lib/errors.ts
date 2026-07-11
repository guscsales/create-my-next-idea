/**
 * Domain error classes shared across every backend module. Route handlers and
 * services throw these; the shared `errorHandler` (see `./error-handler`) maps
 * each one to its HTTP status + body shape.
 */

export class NotFoundError extends Error {
  constructor(message = 'not_found') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  constructor(message = 'conflict') {
    super(message);
    this.name = 'ConflictError';
  }
}

export class UnauthorizedError extends Error {
  constructor(message = 'unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error {
  constructor(message = 'forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

/**
 * Payload thrown when a plan limit is hit. Field names are load-bearing: the
 * error handler returns this object verbatim as the 402 body so the web-app can
 * render the upsell prompt (`{ code, key, planId, limit, used }`).
 */
export interface LimitReachedPayload {
  code: string;
  key: string;
  planId: string;
  limit: number;
  used: number;
}

export class LimitReachedError extends Error {
  readonly code: string;
  readonly key: string;
  readonly planId: string;
  readonly limit: number;
  readonly used: number;

  constructor(payload: LimitReachedPayload) {
    super(`Limit reached for ${payload.key} on plan ${payload.planId}`);
    this.name = 'LimitReachedError';
    this.code = payload.code;
    this.key = payload.key;
    this.planId = payload.planId;
    this.limit = payload.limit;
    this.used = payload.used;
  }
}
