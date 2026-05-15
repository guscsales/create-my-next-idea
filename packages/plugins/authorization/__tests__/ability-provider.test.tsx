import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { AbilityProvider, useAbility } from '../ability-provider';

describe('AbilityProvider', () => {
  it('should throw when useAbility is used outside provider', () => {
    expect(() => {
      renderHook(() => useAbility());
    }).toThrow('useAbility must be used within an AbilityProvider');
  });

  it('should return admin abilities when role is admin', () => {
    const adminRole = 'admin' as const;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AbilityProvider role={adminRole}>{children}</AbilityProvider>
    );

    const { result } = renderHook(() => useAbility(), { wrapper });

    expect(result.current.can('manage', 'all')).toBe(true);
    expect(result.current.can('read', 'Dashboard')).toBe(true);
    expect(result.current.can('manage', 'Organization')).toBe(true);
    expect(result.current.can('manage', 'User')).toBe(true);
  });

  it('should return user abilities when role is user', () => {
    const userRole = 'user' as const;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AbilityProvider role={userRole}>{children}</AbilityProvider>
    );

    const { result } = renderHook(() => useAbility(), { wrapper });

    expect(result.current.can('read', 'Dashboard')).toBe(false);
    expect(result.current.can('manage', 'Organization')).toBe(false);
    expect(result.current.can('manage', 'User')).toBe(false);
    expect(result.current.can('read', 'Content')).toBe(true);
    expect(result.current.can('create', 'Content')).toBe(true);
    expect(result.current.can('read', 'Settings')).toBe(true);
  });
});
