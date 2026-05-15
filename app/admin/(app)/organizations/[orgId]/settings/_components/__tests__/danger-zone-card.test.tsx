import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, type ReactNode } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const mockPush = vi.fn();
const mockRefresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh })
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

const { DangerZoneCard } = await import('../danger-zone-card');

import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { LANGUAGES } from '@/packages/factory/languages';
import { I18nProvider } from '@/packages/plugins/i18n';

describe('DangerZoneCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the danger zone card with delete button', () => {
    render(<DangerZoneCard orgId="org-1" organizationName="Acme Corp" />, {
      wrapper: createWrapper()
    });

    expect(screen.getByText('Danger Zone')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /delete organization/i })
    ).toBeInTheDocument();
  });

  it('should render the generate new api key button', () => {
    render(<DangerZoneCard orgId="org-1" organizationName="Acme Corp" />, {
      wrapper: createWrapper()
    });

    expect(
      screen.getByRole('button', { name: /generate new api key/i })
    ).toBeInTheDocument();
  });

  it('should show confirmation dialog when delete button is clicked', async () => {
    const user = userEvent.setup();

    render(<DangerZoneCard orgId="org-1" organizationName="Acme Corp" />, {
      wrapper: createWrapper()
    });

    await user.click(
      screen.getByRole('button', { name: /delete organization/i })
    );

    expect(
      screen.getByText(/are you sure you want to delete/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
  });

  it('should call delete API and redirect on confirm', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    render(<DangerZoneCard orgId="org-1" organizationName="Acme Corp" />, {
      wrapper: createWrapper()
    });

    await user.click(
      screen.getByRole('button', { name: /delete organization/i })
    );

    // Click the confirm button in the dialog
    const confirmButtons = screen.getAllByRole('button', {
      name: /delete organization/i
    });
    const dialogConfirm = confirmButtons[confirmButtons.length - 1];
    await user.click(dialogConfirm);

    expect(fetch).toHaveBeenCalledWith('/api/organizations/org-1', {
      method: 'DELETE'
    });

    vi.unstubAllGlobals();
  });

  it('should show confirmation dialog when generate new api key is clicked', async () => {
    const user = userEvent.setup();

    render(<DangerZoneCard orgId="org-1" organizationName="Acme Corp" />, {
      wrapper: createWrapper()
    });

    await user.click(
      screen.getByRole('button', { name: /generate new api key/i })
    );

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^generate new key$/i })
    ).toBeInTheDocument();
  });

  it('should call regenerate API on confirm', async () => {
    const user = userEvent.setup();
    const newKey = 'cmni_NewKeyAfterRegeneration12345';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ apiKey: newKey })
      })
    );

    render(<DangerZoneCard orgId="org-1" organizationName="Acme Corp" />, {
      wrapper: createWrapper()
    });

    await user.click(
      screen.getByRole('button', { name: /generate new api key/i })
    );

    const confirmButton = screen.getByRole('button', {
      name: /^generate new key$/i
    });
    await user.click(confirmButton);

    expect(fetch).toHaveBeenCalledWith('/api/organizations/org-1/public-key', {
      method: 'POST'
    });

    vi.unstubAllGlobals();
  });
});
