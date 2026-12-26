'use client';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { cleanVisit } from '@/lib/visits';

let last = '';
// A browser test is not a visitor. A new project gets its own address at once, and that is still one visit.
function send(event: BeforeSendEvent) {
  const visit = cleanVisit(event) as BeforeSendEvent;
  if (navigator.webdriver || visit.url === last) return null;
  last = visit.url;
  return visit;
}

export default function Visits() {
  return <Analytics beforeSend={send} />;
}
