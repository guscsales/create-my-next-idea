import type { ReactElement } from 'react';
import { env } from '@/env';
import { createLoggerClient } from '../logger/logger';
import { getResendClient } from './client';

const logger = createLoggerClient('email');

interface SendEmailParams {
  to: string | string[];
  subject: string;
  react: ReactElement;
}

export async function sendEmail({ to, subject, react }: SendEmailParams) {
  const resend = getResendClient();

  try {
    const result = await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: Array.isArray(to) ? to : [to],
      subject,
      react
    });

    if (result.error) {
      logger.error('Email send failed', {
        to,
        subject,
        errorName: result.error.name,
        errorMessage: result.error.message
      });
      return result;
    }

    logger.info('Email sent', { id: result.data?.id, to, subject });
    return result;
  } catch (error) {
    logger.error('Email send threw', {
      to,
      subject,
      error: error instanceof Error ? error.message : String(error)
    });
    throw error;
  }
}
