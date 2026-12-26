import Link from 'next/link';

export const metadata = { title: 'Page not found' };
export default function NotFound() {
  return (
    <main className="note">
      <h1>This page does not exist</h1>
      <p>Go to the home page. It has all lessons and examples.</p>
      <Link className="btn primary" href="/">
        Home page
      </Link>
    </main>
  );
}
