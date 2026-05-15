'use client';

import { createContext, useContext, useMemo } from 'react';
import { type AppAbility, defineAbilitiesFor } from './abilities';
import type { UserRole } from './roles';

const AbilityContext = createContext<AppAbility | null>(null);

interface AbilityProviderProps {
  role: UserRole;
  children: React.ReactNode;
}

export function AbilityProvider({ role, children }: AbilityProviderProps) {
  const ability = useMemo(() => defineAbilitiesFor(role), [role]);
  return <AbilityContext value={ability}>{children}</AbilityContext>;
}

export function useAbility(): AppAbility {
  const ability = useContext(AbilityContext);
  if (!ability) {
    throw new Error('useAbility must be used within an AbilityProvider');
  }
  return ability;
}
