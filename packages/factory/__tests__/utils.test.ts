import { describe, expect, it } from 'vitest';
import {
  capitalizeWords,
  generateApiKey,
  humanizeTimezone,
  normalizeString,
  randomId
} from '../utils';

describe('normalizeString', () => {
  it('should transliterate accented characters', () => {
    expect(normalizeString('dízimo bíblico')).toBe('dizimo-biblico');
  });

  it('should handle standard lowercase and hyphenation', () => {
    expect(normalizeString('My Blog Post')).toBe('my-blog-post');
  });

  it('should handle Portuguese accents', () => {
    expect(normalizeString('Finanças Bíblicas')).toBe('financas-biblicas');
  });

  it('should handle multiple accent families', () => {
    expect(normalizeString('café résumé naïve')).toBe('cafe-resume-naive');
  });

  it('should handle ñ and ç', () => {
    expect(normalizeString('niño coração')).toBe('nino-coracao');
  });

  it('should preserve numbers', () => {
    expect(normalizeString('Top 10 Posts')).toBe('top-10-posts');
  });

  it('should remove punctuation and special characters', () => {
    expect(normalizeString("What's New? (2024)")).toBe('whats-new-2024');
  });

  it('should collapse multiple hyphens', () => {
    expect(normalizeString('hello--world')).toBe('hello-world');
  });

  it('should handle empty string', () => {
    expect(normalizeString('')).toBe('');
  });

  it('should trim leading and trailing whitespace', () => {
    expect(normalizeString('  hello world  ')).toBe('hello-world');
  });

  it('should handle slashes and special separators', () => {
    expect(normalizeString('tech / code')).toBe('tech-code');
  });

  it('should strip non-alphanumeric chars like middle dot', () => {
    expect(normalizeString('hello·world')).toBe('helloworld');
  });
});

describe('capitalizeWords', () => {
  it('should capitalize the first letter of each word', () => {
    expect(capitalizeWords('hello world')).toBe('Hello World');
  });

  it('should handle single word', () => {
    expect(capitalizeWords('dinheiro')).toBe('Dinheiro');
  });

  it('should handle already capitalized words', () => {
    expect(capitalizeWords('Hello World')).toBe('Hello World');
  });

  it('should handle mixed case', () => {
    expect(capitalizeWords('hELLO wORLD')).toBe('HELLO WORLD');
  });

  it('should handle empty string', () => {
    expect(capitalizeWords('')).toBe('');
  });

  it('should handle accented characters', () => {
    expect(capitalizeWords('finanças bíblicas')).toBe('Finanças Bíblicas');
  });

  it('should handle multiple spaces between words', () => {
    expect(capitalizeWords('hello  world')).toBe('Hello  World');
  });
});

describe('randomId', () => {
  it('should return ~24 chars by default', () => {
    const id = randomId();
    expect(id.length).toBe(24);
  });

  it('should return exactly the requested length', () => {
    expect(randomId(8).length).toBe(8);
    expect(randomId(32).length).toBe(32);
    expect(randomId(64).length).toBe(64);
  });

  it('should only contain alphanumeric characters', () => {
    const id = randomId(100);
    expect(id).toMatch(/^[a-z0-9]+$/);
  });

  it('should produce unique values', () => {
    const ids = new Set(Array.from({ length: 20 }, () => randomId()));
    expect(ids.size).toBe(20);
  });
});

describe('generateApiKey', () => {
  it('should start with cmni_ prefix', () => {
    const key = generateApiKey();
    expect(key.startsWith('cmni_')).toBe(true);
  });

  it('should have a 32-char hash after the prefix', () => {
    const key = generateApiKey();
    const hash = key.replace('cmni_', '');
    expect(hash.length).toBe(32);
  });

  it('should only contain alphanumeric characters in the hash', () => {
    const key = generateApiKey();
    const hash = key.replace('cmni_', '');
    expect(hash).toMatch(/^[a-zA-Z0-9]+$/);
  });

  it('should contain mixed case characters', () => {
    // Generate multiple keys and check at least one has mixed case
    const keys = Array.from({ length: 10 }, () => generateApiKey());
    const hasMixedCase = keys.some((key) => {
      const hash = key.replace('cmni_', '');
      return /[a-z]/.test(hash) && /[A-Z]/.test(hash);
    });
    expect(hasMixedCase).toBe(true);
  });

  it('should produce unique keys', () => {
    const keys = new Set(Array.from({ length: 20 }, () => generateApiKey()));
    expect(keys.size).toBe(20);
  });
});

describe('humanizeTimezone', () => {
  it('renders city name and offset for America/Sao_Paulo', () => {
    expect(humanizeTimezone('America/Sao_Paulo')).toMatch(
      /^Sao Paulo \(GMT-03:00\)$/
    );
  });

  it('renders city name and offset for Asia/Tokyo', () => {
    expect(humanizeTimezone('Asia/Tokyo')).toMatch(/^Tokyo \(GMT\+09:00\)$/);
  });

  it('renders UTC label for UTC', () => {
    expect(humanizeTimezone('UTC')).toMatch(/^UTC/);
  });

  it('falls back to UTC when timezone is undefined', () => {
    expect(humanizeTimezone(undefined)).toMatch(/^UTC/);
  });

  it('falls back to UTC when timezone is null', () => {
    expect(humanizeTimezone(null)).toMatch(/^UTC/);
  });

  it('falls back to UTC when timezone is an empty string', () => {
    expect(humanizeTimezone('')).toMatch(/^UTC/);
  });

  it('falls back to UTC when timezone is invalid', () => {
    expect(humanizeTimezone('Not/A_Real_Zone')).toMatch(/^UTC/);
  });
});
