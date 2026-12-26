'use client';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { cleanVisit } from '@/lib/visits';

// A browser test is not a visitor.
const send = (event: BeforeSendEvent) => (navigator.webdriver ? null : (cleanVisit(event) as BeforeSendEvent));

export default function Visits() {
  return <Analytics beforeSend={send} />;
}
