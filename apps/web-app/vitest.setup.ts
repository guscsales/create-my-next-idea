import '@testing-library/jest-dom';
import { vi } from 'vitest';

// @repo/db's client reads `DATABASE_URL` directly from `process.env` (it must
// not depend on the app's `@/env` module). Unit tests that transitively
// import the real client module — without mocking `@repo/db` itself — never
// issue a real query, but the module still constructs a `postgres()` client
// at import time, which throws if the var is unset. Provide a harmless
// fallback so those tests don't fail solely due to missing env setup.
process.env.DATABASE_URL ??= 'postgres://user:password@localhost:5432/test';

// I18nProvider (used by every admin/www component test) calls useRouter() and
// react-cookie's Cookies. Provide global no-op mocks so tests that wrap with
// I18nProvider don't have to repeat these mocks in every file. Tests that need
// real router behaviour can override with a per-file vi.mock.
vi.mock('next/navigation', async () => {
  const actual =
    await vi.importActual<typeof import('next/navigation')>('next/navigation');
  return {
    ...actual,
    useRouter: () => ({
      refresh: vi.fn(),
      push: vi.fn(),
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      prefetch: vi.fn()
    }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams()
  };
});

vi.mock('react-cookie', async () => {
  const actual =
    await vi.importActual<typeof import('react-cookie')>('react-cookie');
  return {
    ...actual,
    Cookies: class {
      get() {
        return undefined;
      }
      set() {}
      remove() {}
    }
  };
});

// jsdom lacks IntersectionObserver, which framer-motion's `whileInView`
// requires at mount. Provide a no-op stub so components that animate on
// scroll render in tests.
if (typeof globalThis.IntersectionObserver === 'undefined') {
  class MockIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
    root = null;
    rootMargin = '';
    thresholds = [];
  }
  globalThis.IntersectionObserver =
    MockIntersectionObserver as unknown as typeof IntersectionObserver;
}

// jsdom lacks ResizeObserver, which Radix UI primitives (e.g. Popover via
// @radix-ui/react-use-size) require at mount.
if (typeof globalThis.ResizeObserver === 'undefined') {
  class MockResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver =
    MockResizeObserver as unknown as typeof ResizeObserver;
}

// jsdom lacks Element.prototype.scrollIntoView, which cmdk (used by
// InputAutoComplete) calls on its active item via a layout effect.
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
