import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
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

// Both the delete flow (`api.api.organizations({ id }).delete()`) and the
// api-key regeneration flow (via the Eden-backed `useApiKeyMutation` hook) go
// through the Eden client, so mock `@/lib/api`.
const { apiMock, orgById } = vi.hoisted(() => {
  const byId = { 'public-key': { post: vi.fn() }, delete: vi.fn() };
  const organizations = vi.fn(() => byId);
  return { apiMock: { api: { organizations } }, orgById: byId };
});

vi.mock('@/lib/api', () => ({
  api: apiMock,
  edenErrorMessage: (
    error: { value?: { error?: unknown } } | null,
    fallback: string
  ) => {
    const message = error?.value?.error;
    return typeof message === 'string' ? message : fallback;
  }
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

import { LANGUAGES } from '@repo/contracts/languages';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { I18nProvider } from '@/lib/i18n';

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
    orgById.delete.mockResolvedValue({ data: { success: true }, error: null });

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

    await waitFor(() => {
      expect(apiMock.api.organizations).toHaveBeenCalledWith({ id: 'org-1' });
    });
    expect(orgById.delete).toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith('/admin/organizations');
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
    orgById['public-key'].post.mockResolvedValue({
      data: { apiKey: newKey },
      error: null
    });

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

    expect(apiMock.api.organizations).toHaveBeenCalledWith({ id: 'org-1' });
    expect(orgById['public-key'].post).toHaveBeenCalled();
  });
});
