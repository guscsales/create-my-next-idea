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

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      children
    );
  };
}

const { ApiKeyCard } = await import('../api-key-card');

describe('ApiKeyCard', () => {
  const testKey = 'cmni_aBcDeFgHiJkLmNoPqRsTuVwXyZ012345';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the API key card with title and description', () => {
    render(<ApiKeyCard orgId="org-1" initialApiKey={testKey} />, {
      wrapper: createWrapper()
    });

    expect(screen.getByText('API Key')).toBeInTheDocument();
    expect(
      screen.getByText(/use this key to authenticate/i)
    ).toBeInTheDocument();
  });

  it('should display hidden placeholder by default', () => {
    render(<ApiKeyCard orgId="org-1" initialApiKey={testKey} />, {
      wrapper: createWrapper()
    });

    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toContain('•');
    expect(input.value).not.toBe(testKey);
  });

  it('should toggle key visibility when Show button is clicked', async () => {
    const user = userEvent.setup();

    render(<ApiKeyCard orgId="org-1" initialApiKey={testKey} />, {
      wrapper: createWrapper()
    });

    const showButton = screen.getByTitle('Show');
    await user.click(showButton);

    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toBe(testKey);
  });

  it('should render Create My Next Idea API Key label', () => {
    render(<ApiKeyCard orgId="org-1" initialApiKey={testKey} />, {
      wrapper: createWrapper()
    });

    expect(screen.getByText('Create My Next Idea API Key')).toBeInTheDocument();
  });

  it('should not render generate new key button', () => {
    render(<ApiKeyCard orgId="org-1" initialApiKey={testKey} />, {
      wrapper: createWrapper()
    });

    expect(
      screen.queryByRole('button', { name: /generate new/i })
    ).not.toBeInTheDocument();
  });
});
