import {
  type AnyTask,
  type TaskIdentifier,
  type TaskPayload,
  tasks
} from '@trigger.dev/sdk/v3';
import { createLoggerClient } from '@/packages/plugins/logger/logger';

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
