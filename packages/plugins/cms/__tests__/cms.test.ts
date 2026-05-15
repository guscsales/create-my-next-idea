import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createCMSClient, getOGURLs } from '../cms';

// Mock env so Zod validation doesn't fail in test environment
vi.mock('@/env', () => ({
  env: {
    DEFAULT_LANGUAGE: 'en-us',
    NEXT_PUBLIC_WEBSITE_URL: 'http://localhost:3000',
    YOUTUBE_API_KEY: 'test-key'
  }
}));

const FIXTURES_BASE = path.join(__dirname, 'fixtures');

function makeClient(contentPath = 'posts') {
  return createCMSClient({ contentPath, basePath: FIXTURES_BASE });
}

describe('createCMSClient', () => {
  describe('getBySlug', () => {
    it('returns null for a slug that does not exist', async () => {
      const client = makeClient();
      const result = await client.getBySlug('non-existent');
      expect(result).toBeNull();
    });

    it('returns parsed content for a valid slug', async () => {
      const client = makeClient();
      const post = await client.getBySlug('full-post');
      expect(post).not.toBeNull();
      expect(post?.slug).toBe('full-post');
      expect(post?.title).toBe('Full Post');
    });

    it('falls back to filename as slug when frontmatter has no slug', async () => {
      const client = makeClient();
      const post = await client.getBySlug('minimal-post');
      expect(post?.slug).toBe('minimal-post');
    });

    it('parses all optional frontmatter fields', async () => {
      const client = makeClient();
      const post = await client.getBySlug('full-post');
      expect(post?.description).toBe(
        'A post with all frontmatter fields filled in.'
      );
      expect(post?.publishedAt).toBe('2026-01-15');
      expect(post?.updatedAt).toBe('2026-02-01');
      expect(post?.category).toBe('engineering');
    });

    it('parses comma-separated tags string into array', async () => {
      const client = makeClient();
      const post = await client.getBySlug('full-post');
      expect(post?.tags).toEqual(['typescript', 'open-source', 'architecture']);
    });

    it('parses YAML array tags into array', async () => {
      const client = makeClient();
      const post = await client.getBySlug('array-tags-post');
      expect(post?.tags).toEqual(['react', 'typescript']);
    });

    it('returns undefined tags when none are set', async () => {
      const client = makeClient();
      const post = await client.getBySlug('minimal-post');
      expect(post?.tags).toBeUndefined();
    });

    it('returns raw markdown as content', async () => {
      const client = makeClient();
      const post = await client.getBySlug('full-post');
      expect(post?.content).toContain('## Introduction');
      expect(post?.content).toContain('**bold**');
      // Must NOT be pre-rendered HTML
      expect(post?.content).not.toContain('<h2>');
    });
  });

  describe('fetch', () => {
    it('returns all posts in the directory', async () => {
      const client = makeClient();
      const posts = await client.fetch();
      expect(posts).toHaveLength(3);
    });

    it('returns empty array when directory does not exist', async () => {
      const client = createCMSClient({
        contentPath: 'nonexistent',
        basePath: FIXTURES_BASE
      });
      const posts = await client.fetch();
      expect(posts).toEqual([]);
    });

    it('every returned post has at minimum a slug, title, and content', async () => {
      const client = makeClient();
      const posts = await client.fetch();
      for (const post of posts) {
        expect(post.slug).toBeTruthy();
        expect(post.title).toBeTruthy();
        expect(typeof post.content).toBe('string');
      }
    });
  });

  describe('getAllSlugs', () => {
    it('returns a slug for every markdown file', async () => {
      const client = makeClient();
      const slugs = await client.getAllSlugs();
      expect(slugs).toHaveLength(3);
      expect(slugs).toContain('full-post');
      expect(slugs).toContain('minimal-post');
      expect(slugs).toContain('array-tags-post');
    });

    it('returns empty array when directory does not exist', async () => {
      const client = createCMSClient({
        contentPath: 'nonexistent',
        basePath: FIXTURES_BASE
      });
      const slugs = await client.getAllSlugs();
      expect(slugs).toEqual([]);
    });
  });

  describe('getBasePath fallback', () => {
    it('uses getCMSBasePath when basePath is not provided', async () => {
      vi.mock('@/packages/plugins/config', () => ({
        getCMSBasePath: async () => path.join(__dirname, 'fixtures')
      }));

      const client = createCMSClient({ contentPath: 'posts' });
      const slugs = await client.getAllSlugs();
      expect(slugs).toContain('full-post');
    });
  });

  describe('exists', () => {
    it('returns true for an existing slug', async () => {
      const client = makeClient();
      expect(await client.exists('full-post')).toBe(true);
    });

    it('returns false for a missing slug', async () => {
      const client = makeClient();
      expect(await client.exists('does-not-exist')).toBe(false);
    });
  });

  describe('nested paths', () => {
    function docsClient() {
      return createCMSClient({
        contentPath: 'docs',
        basePath: FIXTURES_BASE
      });
    }

    it('getAllSlugs returns slugs with relative nested paths', async () => {
      const slugs = await docsClient().getAllSlugs();
      expect(slugs).toContain('introduction');
      expect(slugs).toContain('api/blocks');
      expect(slugs).toContain('sdk/installation');
    });

    it('getAllSlugs returns POSIX-style slashes on all platforms', async () => {
      const slugs = await docsClient().getAllSlugs();
      const nested = slugs.filter((s) => s.includes('/') || s.includes('\\'));
      expect(nested.length).toBeGreaterThan(0);
      for (const slug of nested) {
        expect(slug).not.toContain('\\');
      }
    });

    it('fetch returns all nested posts', async () => {
      const posts = await docsClient().fetch();
      const slugs = posts.map((p) => p.slug);
      expect(slugs).toContain('introduction');
      expect(slugs).toContain('api/blocks');
      expect(slugs).toContain('sdk/installation');
    });

    it('getBySlug loads a nested page', async () => {
      const post = await docsClient().getBySlug('api/blocks');
      expect(post).not.toBeNull();
      expect(post?.slug).toBe('api/blocks');
      expect(post?.title).toBe('Blocks API');
      expect(post?.content).toContain('Paginated or flat list.');
    });

    it('exists returns true for a nested slug', async () => {
      expect(await docsClient().exists('sdk/installation')).toBe(true);
    });

    it('exists returns false for a nested slug that does not exist', async () => {
      expect(await docsClient().exists('sdk/missing')).toBe(false);
    });
  });
});

describe('getOGURLs', () => {
  it('returns openGraph and twitter metadata with correct URLs', () => {
    const result = getOGURLs('posts', 'my-post');

    expect(result.openGraph.images[0].url).toBe(
      'http://localhost:3000/api/og/posts/my-post'
    );
    expect(result.openGraph.images[0].width).toBe(1200);
    expect(result.openGraph.images[0].height).toBe(630);
    expect(result.openGraph.images[0].alt).toBe('my-post - Open Graph Image');
  });

  it('returns twitter card metadata', () => {
    const result = getOGURLs('pages', 'about');

    expect(result.twitter.card).toBe('summary_large_image');
    expect(result.twitter.images[0]).toBe(
      'http://localhost:3000/api/og/pages/about'
    );
  });
});
