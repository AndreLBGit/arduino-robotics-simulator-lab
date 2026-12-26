import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { NAME, OG, SITE } from '@/lib/site';
import './lab.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Free Arduino simulator online: learn robotics and code', template: '%s | Arduino Uno simulator' },
  description:
    'Learn Arduino and robotics in your browser, with no board. Build circuits, write real code and race a robot. 26 free lessons for students. No account.',
  applicationName: NAME,
  category: 'education',
  openGraph: OG,
  twitter: { card: 'summary_large_image' }
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfbfa' },
    { media: '(prefers-color-scheme: dark)', color: '#1b1f22' }
  ]
};

// Sets the saved theme before the first paint.
const theme =
  "try{var t=JSON.parse(localStorage.getItem('as.theme'));if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        {children}
        <noscript>This page needs JavaScript.</noscript>
      </body>
    </html>
  );
}
