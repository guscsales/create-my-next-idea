import { env } from '@/env';
import { GoogleAnalytics } from './google-analytics';

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '';

export function AppTelemetry() {
  if (!env.ENABLE_TELEMETRY) {
    return null;
  }

  return <GoogleAnalytics measurementId={GA_MEASUREMENT_ID} />;
}
