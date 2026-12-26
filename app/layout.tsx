import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './lab.css';

export const metadata: Metadata = {
  title: { default: 'Arduino Uno simulator', template: '%s | Arduino Uno simulator' },
  description: 'Write a sketch, connect parts to an Arduino Uno and see the result. No board is necessary.'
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
