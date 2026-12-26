import type { MetadataRoute } from 'next';
import { builds, challenges, examples, lessons } from '@/lib/catalog';
import { SITE } from '@/lib/site';

// All pages that a search engine must find. The projects of a person are not in this list.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    '/',
    ...lessons.map(l => `/lesson/${l.n}`),
    ...builds.map(b => `/build/${b.slug}`),
    ...challenges.map(c => `/challenge/${c.slug}`),
    ...examples.map(x => `/example/${x.id}`)
  ].map(path => ({ url: SITE + path }));
}
