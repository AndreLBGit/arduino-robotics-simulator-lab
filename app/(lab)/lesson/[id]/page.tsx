import { publicPage } from '@/components/publicPage';

const page = publicPage('lesson');
export const dynamicParams = false;
export const generateStaticParams = page.params;
export const generateMetadata = page.metadata;
export default page.Page;
