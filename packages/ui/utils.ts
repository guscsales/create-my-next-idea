import { type ClassValue, clsx } from 'clsx';
import { format } from 'date-fns';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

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
 * Normalize a string removing all special characters.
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
    .replace(/[̀-ͯ]/g, '') // strip diacritical marks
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

export const DEBOUNCE_MS = 1300;

// biome-ignore lint/suspicious/noExplicitAny: generic debounce utility
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  ms: number = DEBOUNCE_MS
): T & { cancel: () => void } {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  const debounced = (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), ms);
  };

  debounced.cancel = () => {
    if (timeout) clearTimeout(timeout);
  };

  return debounced as T & { cancel: () => void };
}
