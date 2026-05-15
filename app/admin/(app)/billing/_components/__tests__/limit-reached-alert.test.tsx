// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let searchParamsValue = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParamsValue
}));

vi.mock('@/packages/plugins/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key })
}));

import { LimitReachedAlert } from '../limit-reached-alert';

beforeEach(() => {
  searchParamsValue = new URLSearchParams();
});

describe('LimitReachedAlert', () => {
  it('renders nothing when no limit param', () => {
    const { container } = render(<LimitReachedAlert />);
    expect(container.firstChild).toBeNull();
  });

  it('renders alert with seats description when limit=seats', () => {
    searchParamsValue = new URLSearchParams('limit=seats');
    render(<LimitReachedAlert />);
    expect(screen.getByText('admin_billing_limit_alert_title')).toBeTruthy();
    expect(
      screen.getByText('admin_billing_limit_alert_description_seats')
    ).toBeTruthy();
  });

  it('renders alert with contents description when limit=contents_per_month', () => {
    searchParamsValue = new URLSearchParams('limit=contents_per_month');
    render(<LimitReachedAlert />);
    expect(
      screen.getByText(
        'admin_billing_limit_alert_description_contents_per_month'
      )
    ).toBeTruthy();
  });

  it('renders nothing for unknown limit key (whitelist)', () => {
    searchParamsValue = new URLSearchParams('limit=garbage');
    const { container } = render(<LimitReachedAlert />);
    expect(container.firstChild).toBeNull();
  });
});
