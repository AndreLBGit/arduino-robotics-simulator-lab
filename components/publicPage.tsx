import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import About from '@/components/About';
import AboutHere from '@/components/AboutHere';
import { pageAt, pagesOf } from '@/lib/pages.js';
import { card } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };

/** The exports of a route with one page for each lesson, project, challenge or example. */
export function publicPage(kind: 'lesson' | 'build' | 'challenge' | 'example') {
  const find = async ({ params }: Props) => pageAt(`/${kind}/${(await params).id}`);
  return {
    params: () => pagesOf(kind).map(({ id }) => ({ id })),
    async metadata(props: Props): Promise<Metadata> {
      const page = await find(props);
      if (!page) return {};
      const { path, id, title, description, alt } = page,
        data = card({ path, title, description, alt, file: `${kind}-${id}` });
      return { ...data, title: { absolute: title } };
    },
    async Page(props: Props) {
      const page = await find(props);
      if (!page) notFound();
      return (
        <AboutHere path={page.path}>
          <About path={page.path} />
        </AboutHere>
      );
    }
  };
}
