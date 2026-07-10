import { GoogleAnalytics } from './google-analytics';

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '';
const ENABLE_TELEMETRY =
  process.env.ENABLE_TELEMETRY === 'true' ||
  process.env.ENABLE_TELEMETRY === '1';

export function AppTelemetry() {
  if (!ENABLE_TELEMETRY) {
    return null;
  }

  return <GoogleAnalytics measurementId={GA_MEASUREMENT_ID} />;
}
