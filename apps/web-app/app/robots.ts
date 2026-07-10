import { site } from '@repo/config';
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api'] }],
    sitemap: [`${site.url}/sitemap.xml`],
    host: site.url
  };
}
