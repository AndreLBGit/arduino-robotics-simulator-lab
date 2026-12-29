import type { MetadataRoute } from 'next';
import { pages } from '@/lib/pages.js';
import { SITE } from '@/lib/site';

// All pages that a search engine must find. The projects of a person are not in this list.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/class', ...pages.map(p => p.path)].map(path => ({ url: SITE + path }));
}
