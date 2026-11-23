/**
 * Every user-facing string, in both languages (NFR-15).
 *
 * Nothing in a template may be hard-coded. Strings that an admin manages
 * (schedule items, memories, prompts, hunt missions) are stored bilingually
 * in the database instead and never appear here.
 *
 * The Swahili copy came from the design handoff and still needs a native
 * speaker's review before the party.
 */
export type Lang = 'en' | 'sw';

export interface Chapter {
  kicker: string;
  title: string;
  description: string;
  art: string;
  links: { label: string; path: string }[];
}

export interface Strings {
  langName: string;
  once: string;
  title: string;
  when: string;
  turn: string;
  countdownUnits: [string, string, string, string];
  chapters: Chapter[];
  arcadeKicker: string;
  arcadeTitle: string;
  arcadeDescription: string;
  play: string;
  footer: string;
  brand: string;
}

export const TRANSLATIONS: Record<Lang, Strings> = {
  en: {
    langName: 'English',
    once: 'Once upon a time…',
    title: 'Amelia is turning one',
    when: 'Sunday 13 December · 10:00 am · Arusha',
    turn: 'Turn the page',
    countdownUnits: ['days', 'hrs', 'min', 'sec'],
    chapters: [
      {
        kicker: 'Chapter one',
        title: 'The big day',
        description: "What's happening at the party, hour by hour.",
        art: 'party\ntent',
        links: [{ label: 'Schedule', path: '/schedule' }],
      },
      {
        kicker: 'Chapter two',
        title: 'Her first year',
        description: 'A year of little moments, in photos.',
        art: 'baby\nsteps',
        links: [
          { label: 'Memory timeline', path: '/memories' },
          { label: 'Gallery', path: '/gallery' },
        ],
      },
      {
        kicker: 'Chapter three',
        title: 'Words for Amelia',
        description: 'Leave a note, a wish or a guess about her future.',
        art: 'letter',
        links: [
          { label: 'Guestbook', path: '/guestbook' },
          { label: 'Wishes', path: '/wishes' },
          { label: 'Predictions', path: '/predictions' },
        ],
      },
    ],
    arcadeKicker: 'Chapter four',
    arcadeTitle: 'Strawberry Arcade',
    arcadeDescription: 'Seven games to play at the party.',
    play: 'Play',
    footer: 'Made with love for Amelia',
    brand: 'Our Little Berry',
  },
  sw: {
    langName: 'Kiswahili',
    once: 'Hapo zamani za kale…',
    title: 'Amelia anatimiza mwaka mmoja',
    when: 'Jumapili 13 Desemba · Saa 4:00 asubuhi · Arusha',
    turn: 'Fungua ukurasa',
    countdownUnits: ['siku', 'saa', 'dakika', 'sekunde'],
    chapters: [
      {
        kicker: 'Sura ya kwanza',
        title: 'Siku yenyewe',
        description: 'Kinachoendelea kwenye sherehe, saa kwa saa.',
        art: 'party\ntent',
        links: [{ label: 'Ratiba', path: '/schedule' }],
      },
      {
        kicker: 'Sura ya pili',
        title: 'Mwaka wake wa kwanza',
        description: 'Mwaka wa matukio madogo, kwa picha.',
        art: 'baby\nsteps',
        links: [
          { label: 'Kumbukumbu', path: '/memories' },
          { label: 'Picha', path: '/gallery' },
        ],
      },
      {
        kicker: 'Sura ya tatu',
        title: 'Maneno kwa Amelia',
        description: 'Acha ujumbe, salamu ya heri au utabiri kuhusu maisha yake ya baadaye.',
        art: 'letter',
        links: [
          { label: 'Kitabu cha wageni', path: '/guestbook' },
          { label: 'Salamu za heri', path: '/wishes' },
          { label: 'Utabiri', path: '/predictions' },
        ],
      },
    ],
    arcadeKicker: 'Sura ya nne',
    arcadeTitle: 'Strawberry Arcade',
    arcadeDescription: 'Michezo saba ya kucheza kwenye sherehe.',
    play: 'Cheza',
    footer: 'Imetengenezwa kwa upendo kwa Amelia',
    brand: 'Our Little Berry',
  },
};

/** The five game names shown on the arcade strip. Titles are not translated. */
export const ARCADE_STRIP = [
  'Nappy Dash',
  'Charades',
  'Guess That Song',
  'Berry Match',
  'Dino Run',
];
