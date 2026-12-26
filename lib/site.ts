// The public address. Search engines and link pictures need the full address.
// Vercel gives the address of a copy of this project in VERCEL_PROJECT_PRODUCTION_URL.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = host ? `https://${host}` : 'https://arduino-robotics-simulator-lab.vercel.app';
export const NAME = 'Arduino Robotics Simulator Lab';
export const REPO = 'https://github.com/arbindpd96/arduino-robotics-simulator-lab';
export const OG = { type: 'website', siteName: NAME, locale: 'en_US' } as const;
