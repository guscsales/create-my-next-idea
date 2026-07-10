import { describe, expect, it, vi } from 'vitest';
import { signupSchema } from '../signup-validator';

// signup-validator imports cmniConfig from @repo/config, whose barrel also
// evaluates env.ts at import time. Mock it so Zod env validation doesn't run.
vi.mock('@/env', () => ({
  env: {
    NEXT_PUBLIC_WEBSITE_URL: 'http://localhost:3000'
  }
}));

const validInput = {
  organizationName: 'Acme Inc.',
  name: 'Test User',
  email: 'test@example.com',
  password: 'password123',
  confirmPassword: 'password123'
};

describe('signupSchema', () => {
  it('accepts valid input', () => {
    const result = signupSchema.safeParse(validInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.organizationName).toBe('Acme Inc.');
    }
  });

  it('trims surrounding whitespace from organizationName before validating', () => {
    const result = signupSchema.safeParse({
      ...validInput,
      organizationName: '  Acme Inc.  '
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.organizationName).toBe('Acme Inc.');
    }
  });

  it('rejects empty organizationName with the min-length key', () => {
    const result = signupSchema.safeParse({
      ...validInput,
      organizationName: ''
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const orgIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'organizationName'
      );
      expect(orgIssue?.message).toBe('auth_signup_organization_validation_min');
    }
  });

  it('rejects a single-character organizationName with the min-length key', () => {
    const result = signupSchema.safeParse({
      ...validInput,
      organizationName: 'A'
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const orgIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'organizationName'
      );
      expect(orgIssue?.message).toBe('auth_signup_organization_validation_min');
    }
  });

  it('rejects whitespace-only organizationName after trim', () => {
    const result = signupSchema.safeParse({
      ...validInput,
      organizationName: '   '
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const orgIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'organizationName'
      );
      expect(orgIssue?.message).toBe('auth_signup_organization_validation_min');
    }
  });

  it('rejects password shorter than 8 characters', () => {
    const result = signupSchema.safeParse({
      ...validInput,
      password: 'short',
      confirmPassword: 'short'
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const pwIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'password'
      );
      expect(pwIssue?.message).toBe('auth_signup_password_validation_min');
    }
  });

  it('rejects mismatched passwords', () => {
    const result = signupSchema.safeParse({
      ...validInput,
      password: 'password123',
      confirmPassword: 'different456'
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const mismatchIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'confirmPassword'
      );
      expect(mismatchIssue?.message).toBe('auth_signup_password_mismatch');
    }
  });

  it('returns a full issues array (not just the first issue) when multiple fields fail', () => {
    const result = signupSchema.safeParse({
      organizationName: '',
      name: '',
      email: 'not-an-email',
      password: 'short',
      confirmPassword: 'short'
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Array.isArray(result.error.issues)).toBe(true);
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain('organizationName');
      expect(paths).toContain('name');
      expect(paths).toContain('email');
    }
  });
});
