import { describe, expect, it } from 'vitest';
import { defineAbilitiesFor } from '../abilities';

describe('defineAbilitiesFor', () => {
  describe('admin role', () => {
    const ability = defineAbilitiesFor('admin');

    it('should allow manage on all subjects', () => {
      expect(ability.can('manage', 'Dashboard')).toBe(true);
      expect(ability.can('manage', 'Organization')).toBe(true);
      expect(ability.can('manage', 'User')).toBe(true);
      expect(ability.can('manage', 'Content')).toBe(true);
      expect(ability.can('manage', 'Settings')).toBe(true);
    });

    it('should allow all actions on all subjects', () => {
      expect(ability.can('read', 'Dashboard')).toBe(true);
      expect(ability.can('create', 'Organization')).toBe(true);
      expect(ability.can('update', 'User')).toBe(true);
      expect(ability.can('delete', 'Content')).toBe(true);
    });
  });

  describe('user role', () => {
    const ability = defineAbilitiesFor('user');

    it('should not allow access to Dashboard', () => {
      expect(ability.can('read', 'Dashboard')).toBe(false);
      expect(ability.can('manage', 'Dashboard')).toBe(false);
    });

    it('should not allow manage on Organization', () => {
      expect(ability.can('manage', 'Organization')).toBe(false);
      expect(ability.can('create', 'Organization')).toBe(false);
      expect(ability.can('update', 'Organization')).toBe(false);
      expect(ability.can('delete', 'Organization')).toBe(false);
    });

    it('should allow read on Organization', () => {
      expect(ability.can('read', 'Organization')).toBe(true);
    });

    it('should not allow manage on User', () => {
      expect(ability.can('manage', 'User')).toBe(false);
      expect(ability.can('create', 'User')).toBe(false);
      expect(ability.can('delete', 'User')).toBe(false);
    });

    it('should allow read on User', () => {
      expect(ability.can('read', 'User')).toBe(true);
    });

    it('should allow CRUD on Content', () => {
      expect(ability.can('read', 'Content')).toBe(true);
      expect(ability.can('create', 'Content')).toBe(true);
      expect(ability.can('update', 'Content')).toBe(true);
      expect(ability.can('delete', 'Content')).toBe(true);
    });

    it('should allow read and update on Settings', () => {
      expect(ability.can('read', 'Settings')).toBe(true);
      expect(ability.can('update', 'Settings')).toBe(true);
    });

    it('should not allow delete or create on Settings', () => {
      expect(ability.can('delete', 'Settings')).toBe(false);
      expect(ability.can('create', 'Settings')).toBe(false);
    });
  });

  describe('unknown role', () => {
    // biome-ignore lint/suspicious/noExplicitAny: testing edge case with invalid input
    const ability = defineAbilitiesFor('unknown' as any);

    it('should deny all permissions for unknown roles', () => {
      expect(ability.can('read', 'Dashboard')).toBe(false);
      expect(ability.can('read', 'Organization')).toBe(false);
      expect(ability.can('read', 'Content')).toBe(false);
      expect(ability.can('manage', 'all')).toBe(false);
    });
  });
});
