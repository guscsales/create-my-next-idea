import { createLoggerClient } from '@repo/logger';
import {
  type AnyTask,
  configure,
  type TaskIdentifier,
  type TaskPayload,
  tasks
} from '@trigger.dev/sdk';
import { env } from '@/env';

// Authenticate the dispatcher with the vendor-neutral jobs-queue secret. This
// replaces the SDK's implicit `TRIGGER_SECRET_KEY` process.env lookup, so the
// codebase references only `JOBS_QUEUE_PROVIDER_SECRET_KEY`.
configure({ accessToken: env.JOBS_QUEUE_PROVIDER_SECRET_KEY });

/**
 * Fire-and-forget Trigger.dev dispatch helper — copied from
 * `packages/trigger/utils.ts` (the backend cannot import `packages/trigger`).
 *
 * Dispatch is by STRING task id: `tasks.trigger(taskId, payload)` resolves the
 * task at runtime, so there is NO build-time dependency on the task definitions
 * (Task 14 relocates those). The `<TTask>` generic is type-only.
 *
 * The installed SDK is `@trigger.dev/sdk@4` — its main entry (`.`) re-exports
 * the same `tasks` / `AnyTask` / `TaskIdentifier` / `TaskPayload` that the
 * legacy `/v3` subpath did (both map to `dist/esm/v3/index.js`), so we import
 * from the package root rather than the deprecated `/v3` subpath.
 */
const logger = createLoggerClient('trigger-dispatch');

interface TriggerTaskOptions {
  context?: Record<string, unknown>;
}

export async function triggerTask<TTask extends AnyTask>(
  taskId: TaskIdentifier<TTask>,
  payload: TaskPayload<TTask>,
  options: TriggerTaskOptions = {}
): Promise<{ id: string } | null> {
  const { context = {} } = options;
  try {
    const handle = await tasks.trigger<TTask>(taskId, payload);
    logger.info('Task dispatched', {
      taskId,
      runId: handle.id,
      ...context
    });
    return handle;
  } catch (error) {
    logger.error('Task dispatch failed', {
      taskId,
      error: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : undefined,
      ...context
    });
    return null;
  }
}
