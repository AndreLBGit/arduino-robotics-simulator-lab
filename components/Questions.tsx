// The questions at the end of the home page. Search engines read the same text as structured data.
import { NAME, REPO, SITE } from '@/lib/site';
import styles from '@/app/home.module.css';

const QUESTIONS: [string, string][] = [
  [
    'Do I need an Arduino board?',
    'No. The simulator has an Arduino Uno, a breadboard, sensors, motors and a robot car. When your project works, you can build it with a real Uno.'
  ],
  [
    'How do I send my sketch to a real Uno?',
    'Click Send to my Uno. The app checks your circuit and gives you the file for the Arduino IDE. A copy of the app on your own computer sends the sketch with one click.'
  ],
  [
    'Is the Arduino simulator free?',
    'Yes. It is free and open source, and you need no account. You can also run it on your own computer without internet.'
  ],
  [
    'I am new to code. Where do I start?',
    'Start with lesson 1. You turn on one LED in five minutes. Each lesson adds one new idea, and lesson 26 is a robot that follows a line.'
  ],
  [
    'Is it real Arduino code?',
    'Yes. You write C++ sketches with setup() and loop(), as in the Arduino IDE. It includes libraries for servo motors, displays, NeoPixels and sensors. Some libraries are not available yet.'
  ],
  [
    'Can I learn robotics without a robot kit?',
    'Yes. You write the code for a robot car with two motors, a distance sensor and three line sensors. Then you race it, park it or find the way out of a maze.'
  ],
  [
    'Where are my projects?',
    'They are in your browser. Click Save to get a file. Open this file on a different computer, and you continue at the same step.'
  ],
  [
    'Which browser do I need?',
    'Tests run in Google Chrome on a computer. Other new browsers can work, but there is no test for them yet.'
  ],
  [
    'Can I use it on a phone?',
    'Yes. You can read the lessons, run a sketch and change code. To connect wires, a computer with a mouse is easier.'
  ]
];

const data = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: NAME,
      url: SITE,
      image: `${SITE}/og/home.png`,
      description:
        'A free Arduino Uno simulator for students. Build circuits, write code and drive a robot in the browser.',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      inLanguage: 'en',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      license: `${REPO}/blob/main/LICENSE`,
      sameAs: REPO
    },
    {
      '@type': 'FAQPage',
      mainEntity: QUESTIONS.map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text }
      }))
    }
  ]
};

export default function Questions() {
  return (
    <section id="questions" className={styles.block}>
      <h2>Questions</h2>
      <dl className={styles.questions}>
        {QUESTIONS.map(([q, a]) => (
          <div key={q}>
            <dt>{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
      />
    </section>
  );
}
