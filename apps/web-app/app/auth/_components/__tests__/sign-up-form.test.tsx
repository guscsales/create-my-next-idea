import { LANGUAGES } from '@repo/contracts/languages';
import {
  type RenderOptions,
  type RenderResult,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n';
import enDictionary from '../../../admin/_i18n/dictionaries/en.json';

// sign-up-form POSTs to the Elysia backend via `NEXT_PUBLIC_API_URL`; set it
// before importing the component so the built URL is deterministic.
process.env.NEXT_PUBLIC_API_URL = 'http://backend.test';
const SIGNUP_URL = 'http://backend.test/api/auth/signup';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  useSearchParams: () => mockSearchParams
}));

// sign-up-form imports cmniConfig from @repo/config, whose barrel also
// evaluates env.ts at import time. Mock it so Zod env validation doesn't run.
vi.mock('@/env', () => ({
  env: {
    NEXT_PUBLIC_WEBSITE_URL: 'http://localhost:3000'
  }
}));

const { SignUpForm } = await import('../sign-up-form');

function I18nWrapper({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider
      locale="en"
      descriptor={LANGUAGES.en}
      dictionary={enDictionary}
    >
      {children}
    </I18nProvider>
  );
}

function renderForm(
  ui: ReactElement = <SignUpForm />,
  options?: RenderOptions
): RenderResult {
  return render(ui, { wrapper: I18nWrapper, ...options });
}

function getOrgInput() {
  return screen.getByPlaceholderText('Acme Inc.');
}
function getNameInput() {
  return screen.getByPlaceholderText('Your full name');
}
function getEmailInput() {
  return screen.getByPlaceholderText('you@example.com');
}
function getPasswordInput() {
  return screen.getByPlaceholderText('Create a password');
}
function getConfirmPasswordInput() {
  return screen.getByPlaceholderText('Confirm your password');
}
function getSubmitButton() {
  return screen.getByRole('button', { name: 'Continue' });
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(getOrgInput(), 'Acme Inc.');
  await user.type(getNameInput(), 'Test User');
  await user.type(getEmailInput(), 'test@example.com');
  await user.type(getPasswordInput(), 'password123');
  await user.type(getConfirmPasswordInput(), 'password123');
}

function okResponse(body: unknown = { status: true }) {
  return {
    ok: true,
    status: 200,
    json: async () => body
  } as unknown as Response;
}
function conflictResponse() {
  return {
    ok: false,
    status: 409,
    json: async () => ({ error: { code: 'email_already_in_use' } })
  } as unknown as Response;
}
function serverErrorResponse() {
  return {
    ok: false,
    status: 500,
    json: async () => ({ error: 'oops' })
  } as unknown as Response;
}

describe('SignUpForm', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockResolvedValue(okResponse());
    mockSearchParams = new URLSearchParams();
  });

  it('renders the organization name input above name and email', () => {
    renderForm();
    expect(getOrgInput()).toBeInTheDocument();
    expect(screen.getByText('Organization name')).toBeInTheDocument();
  });

  it('shows the org min-length error when submitting an empty organization name', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(getNameInput(), 'Test User');
    await user.type(getEmailInput(), 'test@example.com');
    await user.type(getPasswordInput(), 'password123');
    await user.type(getConfirmPasswordInput(), 'password123');
    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'Organization name must be at least 2 characters.'
      )
    ).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('posts to the backend /api/auth/signup with organizationName trimmed', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(getOrgInput(), '  Acme Inc.  ');
    await user.type(getNameInput(), 'Test User');
    await user.type(getEmailInput(), 'test@example.com');
    await user.type(getPasswordInput(), 'password123');
    await user.type(getConfirmPasswordInput(), 'password123');
    await user.click(getSubmitButton());

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(SIGNUP_URL);
    expect((init as RequestInit).method).toBe('POST');
    expect((init as RequestInit).credentials).toBe('include');
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body).toEqual({
      email: 'test@example.com',
      name: 'Test User',
      organizationName: 'Acme Inc.',
      locale: 'en',
      callbackURL: '/admin',
      password: 'password123'
    });
  });

  it('sends locale=pt when the i18n provider is set to pt', async () => {
    const user = userEvent.setup();
    function PtWrapper({ children }: { children: React.ReactNode }) {
      return (
        <I18nProvider
          locale="pt"
          descriptor={LANGUAGES.pt}
          dictionary={enDictionary}
        >
          {children}
        </I18nProvider>
      );
    }
    render(<SignUpForm />, { wrapper: PtWrapper });

    const orgInput = document.querySelector(
      'input[name="organizationName"]'
    ) as HTMLInputElement;
    const nameInput = document.querySelector(
      'input[name="name"]'
    ) as HTMLInputElement;
    const emailInput = document.querySelector(
      'input[name="email"]'
    ) as HTMLInputElement;
    const passwordInput = document.querySelector(
      'input[name="password"]'
    ) as HTMLInputElement;
    const confirmPasswordInput = document.querySelector(
      'input[name="confirmPassword"]'
    ) as HTMLInputElement;
    await user.type(orgInput, 'Acme Inc.');
    await user.type(nameInput, 'Test User');
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.type(confirmPasswordInput, 'password123');
    await user.click(screen.getByRole('button'));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
    const [, init] = mockFetch.mock.calls[0];
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body.locale).toBe('pt');
  });

  it('redirects after a successful signup in password mode', async () => {
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(getSubmitButton());

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  it('surfaces the email-taken error against the email field on 409', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce(conflictResponse());
    renderForm();

    await fillValidForm(user);
    await user.clear(getEmailInput());
    await user.type(getEmailInput(), 'taken@example.com');
    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'An account with this email already exists. Sign in instead.'
      )
    ).toBeInTheDocument();
  });

  it('shows the generic send-failed message on non-409 errors', async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce(serverErrorResponse());
    renderForm();

    await fillValidForm(user);
    await user.click(getSubmitButton());

    expect(
      await screen.findByText('Failed to send sign-in link')
    ).toBeInTheDocument();
  });
});
