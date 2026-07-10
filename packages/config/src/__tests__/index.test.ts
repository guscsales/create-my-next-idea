import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    NEXT_PUBLIC_WEBSITE_URL: 'https://example.com/'
  }
}));

describe('@repo/config', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('exposes site with a trailing slash stripped from the URL', async () => {
    const { site } = await import('../index');
    expect(site.url).toBe('https://example.com');
    expect(site.name).toBe('Create My Next Idea');
  });

  it('canonical() builds an absolute URL from a pathname', async () => {
    const { canonical } = await import('../index');
    expect(canonical('/blog/post')).toBe('https://example.com/blog/post');
    expect(canonical('no-leading-slash')).toBe(
      'https://example.com/no-leading-slash'
    );
  });

  it('getCMSBasePath() resolves the .cms/database dir under cwd', async () => {
    const { getCMSBasePath } = await import('../index');
    expect(getCMSBasePath()).toBe(path.join(process.cwd(), './.cms/database'));
  });

  it('re-exports cmniConfig unchanged', async () => {
    const { cmniConfig } = await import('../index');
    expect(cmniConfig.authenticatedPaths).toEqual(['^/admin']);
    expect(cmniConfig.loginType).toBe('emailAndPassword');
  });

  it('getAuthenticatedPaths() returns cmniConfig.authenticatedPaths', async () => {
    const { getAuthenticatedPaths, cmniConfig } = await import('../index');
    expect(getAuthenticatedPaths()).toBe(cmniConfig.authenticatedPaths);
  });
});
