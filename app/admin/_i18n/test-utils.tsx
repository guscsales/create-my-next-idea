import {
  type RenderHookOptions,
  type RenderHookResult,
  type RenderOptions,
  type RenderResult,
  render,
  renderHook as renderHookBase
} from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { LANGUAGES } from '@/packages/factory/languages';
import { I18nProvider } from '@/packages/plugins/i18n';
import enDictionary from './dictionaries/en.json';

export function AdminI18nWrapper({ children }: { children: ReactNode }) {
  return (
    <I18nProvider
      locale="en"
      descriptor={LANGUAGES.en}
      dictionary={enDictionary as Record<string, string>}
    >
      {children}
    </I18nProvider>
  );
}

export function renderWithAdminI18n(
  ui: ReactElement,
  options?: RenderOptions
): RenderResult {
  return render(ui, { wrapper: AdminI18nWrapper, ...options });
}

export function renderHookWithAdminI18n<TResult, TProps>(
  callback: (props: TProps) => TResult,
  options?: Omit<RenderHookOptions<TProps>, 'wrapper'>
): RenderHookResult<TResult, TProps> {
  return renderHookBase(callback, { wrapper: AdminI18nWrapper, ...options });
}
