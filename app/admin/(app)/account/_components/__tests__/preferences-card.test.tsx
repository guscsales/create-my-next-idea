import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { LANGUAGES } from '@/packages/factory/languages';
import { I18nProvider } from '@/packages/plugins/i18n';

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.scrollIntoView = () => {};
});

const mockUpdate = vi.fn();

vi.mock('../../_hooks/use-account-metadata', () => ({
  useAccountMetadata: () => ({
    updateAccountMetadata: mockUpdate,
    isPendingUpdateAccountMetadata: false,
    updateAccountMetadataError: null
  })
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(I18nProvider, {
        locale: 'en',
        descriptor: LANGUAGES.en,
        dictionary: enDictionary as Record<string, string>,
        children
      })
    );
  };
}

const { PreferencesCard } = await import('../preferences-card');

describe('PreferencesCard', () => {
  beforeEach(() => {
    mockUpdate.mockReset();
    mockUpdate.mockResolvedValue({ locale: 'pt' });
  });

  it('renders the title, description and language label', () => {
    render(<PreferencesCard initialLocale="en" />, {
      wrapper: createWrapper()
    });

    expect(screen.getByText('Preferences')).toBeInTheDocument();
    expect(screen.getByText('Language')).toBeInTheDocument();
  });

  it('exposes both supported languages as options', () => {
    render(<PreferencesCard initialLocale="en" />, {
      wrapper: createWrapper()
    });

    // Radix Select keeps a hidden native <select> for accessibility/forms.
    const nativeSelect = document.querySelector(
      'select[name="locale"]'
    ) as HTMLSelectElement | null;
    expect(nativeSelect).not.toBeNull();
    const optionValues = Array.from(nativeSelect!.options).map((o) => o.value);
    expect(optionValues).toEqual(expect.arrayContaining(['en', 'pt']));
  });

  it('disables Save initially because the form is not dirty', () => {
    render(<PreferencesCard initialLocale="en" />, {
      wrapper: createWrapper()
    });

    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
  });
});
