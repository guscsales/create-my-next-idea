import { format, formatDistanceToNow } from 'date-fns';

const dateFormats = {
  date: 'MM/dd/yyyy',
  dateTime: 'MM/dd/yyyy hh:mm a',
  time: 'hh:mm a'
} as const;

type DateFormatKey = keyof typeof dateFormats;

/**
 * Format a date using predefined styles (date, dateTime, time).
 *
 * @param value - The date string or Date object to format
 * @param style - The format style to use (defaults to 'date')
 * @returns The formatted date string
 */
export function formatDate(
  value: string | Date,
  style: DateFormatKey = 'date'
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return format(date, dateFormats[style]);
}

/**
 * Format a date as a human-readable relative time string (e.g. "5 minutes ago").
 *
 * @param value - The date string or Date object to format
 * @returns The relative time string with suffix
 */
export function formatTimeAgo(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return formatDistanceToNow(date, { addSuffix: true });
}

/**
 * Return a promise that resolves after the given milliseconds.
 *
 * @param ms - The number of milliseconds to wait
 * @returns A promise that resolves after the delay
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Capitalize the first letter of each word in a string.
 *
 * @param value - The string to capitalize
 * @returns The string with each word capitalized
 */
export function capitalizeWords(value: string): string {
  return value.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
}

/**
 * Normalize a string removing all special characters
 *
 * @param value - The value to normalize
 * @param whiteSpaceReplace - The character to replace white spaces
 * @returns The normalized value
 */
export function normalizeString(
  value: string,
  whiteSpaceReplace = '-'
): string {
  return value
    .split('\n')[0] // take only the first line
    .trim()
    .toLowerCase()
    .normalize('NFD') // decompose accents (é → e + ´)
    .replace(/[\u0300-\u036f]/g, '') // strip diacritical marks
    .replace(/ñ/g, 'n')
    .replace(/ç/g, 'c')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9\s-]/g, '') // remove non-alphanumeric chars
    .replace(/\s+/g, whiteSpaceReplace) // whitespace → hyphen
    .replace(/-+/g, '-') // collapse multiple hyphens
    .replace(/^-|-$/g, ''); // trim leading/trailing hyphens
}

/**
 * Normalize a number string removing all special characters
 * E.g.:
    '123.456.789-00' -> '12345678900'
    '123.456.789/0001-00' -> '12345678900'
    '(123) 456-789-00' -> '12345678900'
 *
 * @param value - The value to normalize
 * @returns The normalized value
 */
export const normalizeNumberString = (value: string) => {
  return value.replace(/[^0-9]/g, '');
};

/**
 * Format a message with the given data
 *
 * @param message - The message to format
 * @param data - The data to format the message with
 * @returns The formatted message
 */
export const t = (message: string, data: Record<string, string | number>) => {
  /* TODO: @gus improve for i18n */
  return Object.keys(data).reduce(
    (result, key) =>
      result.replace(new RegExp(`<${key}>`, 'g'), data[key]!.toString()),
    message
  );
};

/**
 * Generate a random ID
 *
 * @returns A random string
 */
export const randomId = (length = 24) => {
  let result = '';
  while (result.length < length) {
    result += Math.random().toString(36).substring(2);
  }
  return result.substring(0, length);
};

/**
 * Generate a public API key with the format `cmni_<mixed-case-alphanumeric-hash>`
 *
 * @returns A public key string starting with `cmni_`
 */
export function generateApiKey(): string {
  const hash = randomId(32)
    .split('')
    .map((c) => (Math.random() > 0.5 ? c.toUpperCase() : c))
    .join('');
  return `cmni_${hash}`;
}

function _resolveTimezone(tz: string | undefined | null): string {
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}

/**
 * Render an IANA timezone as a human-readable label with its current offset.
 * Falls back to UTC for empty/invalid input.
 *
 * @example humanizeTimezone('America/Sao_Paulo') -> "Sao Paulo (GMT-03:00)"
 */
export function humanizeTimezone(tz: string | undefined | null): string {
  const resolved = _resolveTimezone(tz);
  const parts = resolved.split('/');
  const city = (parts[parts.length - 1] || resolved).replace(/_/g, ' ');
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: resolved,
      timeZoneName: 'longOffset'
    }).formatToParts(new Date());
    const offset = formatted.find((p) => p.type === 'timeZoneName')?.value;
    return offset ? `${city} (${offset})` : city;
  } catch {
    return city;
  }
}
