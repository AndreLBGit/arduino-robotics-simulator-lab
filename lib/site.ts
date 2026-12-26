// The public address. Search engines and link pictures need the full address.
// Vercel gives the address of a copy of this project in VERCEL_PROJECT_PRODUCTION_URL.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = host ? `https://${host}` : 'https://arduino-robotics-simulator-lab.vercel.app';
export const NAME = 'Arduino Robotics Simulator Lab';
export const REPO = 'https://github.com/arbindpd96/arduino-robotics-simulator-lab';
type Card = { path: string; title: string; description: string; file: string; alt: string };
/** The data that a chat or a social site shows for a link. scripts/cards.mjs makes the pictures. */
export const card = ({ path, title, description, file, alt }: Card) => {
  const images = [{ url: `/og/${file}.png`, width: 1200, height: 630, alt }];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...OG, url: path, title, description, images },
    twitter: { card: 'summary_large_image' as const, title, description, images }
  };
};
export const OG = { type: 'website', siteName: NAME, locale: 'en_US' } as const;
