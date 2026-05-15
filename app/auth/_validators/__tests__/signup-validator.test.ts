import { describe, expect, it } from 'vitest';
import { signupSchema } from '../signup-validator';

describe('signupSchema', () => {
  it('accepts valid input', () => {
    const result = signupSchema.safeParse({
      organizationName: 'Acme Inc.',
      name: 'Test User',
      email: 'test@example.com'
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.organizationName).toBe('Acme Inc.');
    }
  });

  it('trims surrounding whitespace from organizationName before validating', () => {
    const result = signupSchema.safeParse({
      organizationName: '  Acme Inc.  ',
      name: 'Test User',
      email: 'test@example.com'
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.organizationName).toBe('Acme Inc.');
    }
  });

  it('rejects empty organizationName with the min-length key', () => {
    const result = signupSchema.safeParse({
      organizationName: '',
      name: 'Test User',
      email: 'test@example.com'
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
      organizationName: 'A',
      name: 'Test User',
      email: 'test@example.com'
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
      organizationName: '   ',
      name: 'Test User',
      email: 'test@example.com'
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const orgIssue = result.error.issues.find(
        (issue) => issue.path[0] === 'organizationName'
      );
      expect(orgIssue?.message).toBe('auth_signup_organization_validation_min');
    }
  });

  it('returns a full issues array (not just the first issue) when multiple fields fail', () => {
    const result = signupSchema.safeParse({
      organizationName: '',
      name: '',
      email: 'not-an-email'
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
