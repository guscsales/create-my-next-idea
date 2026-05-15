import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { env } from '@/env';
import { getCMSBasePath } from '../config';
import { createLoggerClient } from '../logger/logger';

const logger = createLoggerClient('ContentService');

export interface CMSContent {
  slug: string;
  title: string;
  content: string;
  description?: string;
  publishedAt?: string;
  updatedAt?: string;
  category?: string;
  tags?: string[];
}

export interface CMSClientOptions {
  /**
   * Base path relative to the utils package data folder
   * @example 'pages' or 'blog'
   */
  contentPath: string;
  /**
   * Override the base directory (useful for tests pointing to fixtures)
   */
  basePath?: string;
}

/**
 * Creates a CMS client for reading and parsing markdown files
 * @param options - Configuration options for the CMS client
 * @returns CMS client with methods to fetch and parse content
 *
 * @example
 * const postsClient = createCMSClient({ contentPath: 'posts' });
 * const post = await postsClient.getBySlug('my-post');
 */
export const createCMSClient = (options: CMSClientOptions) => {
  const { contentPath, basePath } = options;

  const getBasePath = async () => {
    if (basePath) return path.join(basePath, contentPath);
    const cmsBase = await getCMSBasePath();
    return path.join(cmsBase, contentPath);
  };

  const parseMarkdownFile = async (
    filePath: string,
    defaultSlug?: string
  ): Promise<CMSContent> => {
    const fileContents = await fs.promises.readFile(filePath, 'utf8');
    const { data, content } = matter(fileContents);

    const filename = path.basename(filePath, '.md');
    const slug = (data.slug as string) || defaultSlug || filename;

    const rawTags = data.tags as string | string[] | undefined;
    const tags: string[] | undefined = rawTags
      ? Array.isArray(rawTags)
        ? rawTags
        : rawTags.split(',').map((t) => t.trim())
      : undefined;

    const toDateString = (value: unknown): string | undefined => {
      if (!value) return undefined;
      if (value instanceof Date) return value.toISOString().split('T')[0];
      return String(value);
    };

    return {
      slug,
      title: data.title as string,
      description: data.description as string | undefined,
      publishedAt: toDateString(data.publishedAt),
      updatedAt: toDateString(data.updatedAt),
      category: data.category as string | undefined,
      tags,
      content
    };
  };

  const collectMarkdownFiles = async (
    dir: string,
    prefix = ''
  ): Promise<{ filePath: string; slug: string }[]> => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    const results: { filePath: string; slug: string }[] = [];

    for (const entry of entries) {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const nested = await collectMarkdownFiles(
          entryPath,
          prefix ? `${prefix}/${entry.name}` : entry.name
        );
        results.push(...nested);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        const basename = path.basename(entry.name, '.md');
        const slug = prefix ? `${prefix}/${basename}` : basename;
        results.push({ filePath: entryPath, slug });
      }
    }

    return results;
  };

  return {
    async getBySlug(slug: string): Promise<CMSContent | null> {
      try {
        const basePath = await getBasePath();
        const filePath = path.join(basePath, `${slug}.md`);

        if (!fs.existsSync(filePath)) {
          return null;
        }

        return await parseMarkdownFile(filePath, slug);
      } catch (error) {
        logger.error(`Error fetching content for slug "${slug}":`, error);
        return null;
      }
    },

    async fetch(): Promise<CMSContent[]> {
      try {
        const basePath = await getBasePath();

        if (!fs.existsSync(basePath)) {
          return [];
        }

        const files = await collectMarkdownFiles(basePath);

        return await Promise.all(
          files.map(({ filePath, slug }) => parseMarkdownFile(filePath, slug))
        );
      } catch (error) {
        logger.error('Error fetching all content:', error);
        return [];
      }
    },

    async getAllSlugs(): Promise<string[]> {
      try {
        const basePath = await getBasePath();

        if (!fs.existsSync(basePath)) {
          return [];
        }

        const files = await collectMarkdownFiles(basePath);
        return files.map((f) => f.slug);
      } catch (error) {
        logger.error('Error fetching slugs:', error);
        return [];
      }
    },

    async exists(slug: string): Promise<boolean> {
      try {
        const basePath = await getBasePath();
        const filePath = path.join(basePath, `${slug}.md`);
        return fs.existsSync(filePath);
      } catch (error) {
        logger.error(
          `Error checking if content exists for slug "${slug}":`,
          error
        );
        return false;
      }
    }
  };
};

/**
 * Generate Open Graph image URLs for CMS content
 */
export const getOGURLs = (context: string, page: string) => {
  const baseURL = env.NEXT_PUBLIC_WEBSITE_URL;
  const ogImageUrl = `${baseURL}/api/og/${context}/${page}`;

  return {
    openGraph: {
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${page} - Open Graph Image`
        }
      ]
    },
    twitter: {
      card: 'summary_large_image' as const,
      images: [ogImageUrl]
    }
  };
};
