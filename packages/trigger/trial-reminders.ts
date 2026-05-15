import { logger, schedules } from '@trigger.dev/sdk/v3';
import { and, eq, gte, isNotNull, lte } from 'drizzle-orm';
import { db } from '@/packages/plugins/database/primary/client';
import { subscriptions } from '@/packages/plugins/database/primary/schemas/subscriptions';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import type { stripeSendBillingEmail } from './stripe-send-billing-email';
import { triggerTask } from './utils';

const localLogger = createLoggerClient('trial-reminders');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

interface ReminderWindow {
  kind: 'trial_d3' | 'trial_d1' | 'trial_ended';
  startOffsetMs: number;
  endOffsetMs: number;
}

const WINDOWS: ReminderWindow[] = [
  {
    kind: 'trial_d3',
    startOffsetMs: 3 * ONE_DAY_MS,
    endOffsetMs: 2 * ONE_DAY_MS
  },
  { kind: 'trial_d1', startOffsetMs: 1 * ONE_DAY_MS, endOffsetMs: 0 },
  { kind: 'trial_ended', startOffsetMs: 0, endOffsetMs: -1 * ONE_DAY_MS }
];

export const trialReminders = schedules.task({
  id: 'trial-reminders',
  cron: '0 12 * * *',
  maxDuration: 300,
  run: async () => {
    logger.info('Running trial-reminders sweep');
    const now = new Date();
    let dispatched = 0;

    for (const window of WINDOWS) {
      const endDate = new Date(now.getTime() + window.endOffsetMs);
      const startDate = new Date(now.getTime() + window.startOffsetMs);

      const rows = await db
        .select({ userId: subscriptions.userId })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.plan, 'trial'),
            isNotNull(subscriptions.trialEndsAt),
            gte(subscriptions.trialEndsAt, endDate),
            lte(subscriptions.trialEndsAt, startDate)
          )
        );

      for (const row of rows) {
        await triggerTask<typeof stripeSendBillingEmail>(
          'stripe-send-billing-email',
          { userId: row.userId, kind: window.kind },
          { context: { userId: row.userId, kind: window.kind } }
        );
        dispatched += 1;
      }
    }

    localLogger.info('Trial reminder sweep complete', { dispatched });
    return { dispatched };
  }
});
