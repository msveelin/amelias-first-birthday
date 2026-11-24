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

export interface PageStrings {
  back: string;
  schedule: { chapter: string; title: string; empty: string };
}

export interface AdminStrings {
  signInTitle: string;
  email: string;
  password: string;
  signIn: string;
  signOut: string;
  signInFailed: string;
  signedInAs: string;
  openHost: string;
  nav: {
    guests: string;
    approvals: string;
    event: string;
    memories: string;
    gallery: string;
    games: string;
    scores: string;
  };
  notBuiltYet: string;
  guestsTitle: string;
  guestsKicker: string;
  searchNames: string;
  addGuest: string;
  colName: string;
  colGroup: string;
  colGalleryOpened: string;
  colUploads: string;
  groups: { family: string; friends: string; neighbours: string; other: string };
  note: string;
  edit: string;
  save: string;
  cancel: string;
  remove: string;
  confirmRemove: string;
  duplicateName: string;
  yes: string;
  no: string;
  noGuests: string;
  loading: string;
  eventTitle: string;
  eventKicker: string;
  childName: string;
  startsAt: string;
  venueName: string;
  city: string;
  mapUrl: string;
  dateLineEn: string;
  dateLineSw: string;
  dateLineHelp: string;
  saved: string;
  siteBaseUrl: string;
  siteBaseUrlHelp: string;
  scheduleTitle: string;
  scheduleKicker: string;
  addScheduleLine: string;
  colTime: string;
  colTitleEn: string;
  colTitleSw: string;
  colDescriptionEn: string;
  colDescriptionSw: string;
  noScheduleLines: string;
  qrTitle: string;
  qrKicker: string;
  qrOpen: string;
  qrPrint: string;
  qrScan: string;
  qrNeedsAddress: string;
  qrTargets: {
    home: string;
    schedule: string;
    gallery: string;
    guestbook: string;
    wishes: string;
    arcade: string;
  };
}

export interface Strings {
  langName: string;
  /** `title` carries a `{name}` token, filled from the event row (FR-A5). */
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
  pages: PageStrings;
  admin: AdminStrings;
}

export const TRANSLATIONS: Record<Lang, Strings> = {
  en: {
    langName: 'English',
    once: 'Once upon a time…',
    title: '{name} is turning one',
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
    pages: {
      back: 'Home',
      schedule: {
        chapter: 'Chapter one',
        title: 'Schedule',
        empty: 'The schedule goes up soon.',
      },
    },
    admin: {
      signInTitle: 'Admin sign-in',
      email: 'Email',
      password: 'Password',
      signIn: 'Sign in',
      signOut: 'Sign out',
      signInFailed: 'That email and password do not match.',
      signedInAs: 'Signed in as',
      openHost: 'Open host controls',
      nav: {
        guests: 'Guests',
        approvals: 'Approvals',
        event: 'Event & schedule',
        memories: 'Memories',
        gallery: 'Gallery',
        games: 'Games',
        scores: 'Scores & sessions',
      },
      notBuiltYet: 'Not built yet',
      guestsTitle: 'Guest list',
      guestsKicker: 'guests expected',
      searchNames: 'Search names',
      addGuest: '+ Add guest',
      colName: 'Name (as typed by guest)',
      colGroup: 'Group',
      colGalleryOpened: 'Gallery opened',
      colUploads: 'Uploads',
      groups: {
        family: 'Family',
        friends: 'Friends',
        neighbours: 'Neighbours',
        other: 'Other',
      },
      note: 'Note',
      edit: 'Edit',
      save: 'Save',
      cancel: 'Cancel',
      remove: 'Remove',
      confirmRemove: 'Remove this guest from the list?',
      duplicateName:
        '{name} is already on the list. Names have to be different for the gallery to tell guests apart — add a middle name or an initial.',
      yes: 'Yes',
      no: 'No',
      noGuests: 'No guests on the list yet.',
      loading: 'Loading…',
      eventTitle: 'Event & schedule',
      eventKicker: 'One party, one row',
      childName: "Child's name",
      startsAt: 'Starts at',
      venueName: 'Venue',
      city: 'City',
      mapUrl: 'Map link',
      dateLineEn: 'Date line (English)',
      dateLineSw: 'Date line (Kiswahili)',
      dateLineHelp:
        'Shown under the title on the homepage. Written by hand, so change it yourself whenever you move the start time — nothing rewrites it. Swahili counts the hours from dawn, where 10:00 am is "saa nne asubuhi", which no date formatter will produce.',
      saved: 'Saved',
      siteBaseUrl: 'Site address',
      siteBaseUrlHelp:
        'Where the site answers on the day, e.g. https://ourlittleberry.site. The printed QR codes are built from this.',
      scheduleTitle: 'Schedule',
      scheduleKicker: 'What happens when',
      addScheduleLine: '+ Add a line',
      colTime: 'Time',
      colTitleEn: 'Title (English)',
      colTitleSw: 'Title (Kiswahili)',
      colDescriptionEn: 'Description (English)',
      colDescriptionSw: 'Description (Kiswahili)',
      noScheduleLines: 'Nothing on the schedule yet.',
      qrTitle: 'QR cards',
      qrKicker: 'Print, cut out and place around the party',
      qrOpen: 'Print QR cards',
      qrPrint: 'Print',
      qrScan: 'Scan to open',
      qrNeedsAddress:
        'Set the site address first — the codes are built from it, and a card printed without it points nowhere.',
      qrTargets: {
        home: 'The birthday page',
        schedule: 'Schedule',
        gallery: 'Photo gallery',
        guestbook: 'Guestbook',
        wishes: 'Wishes for Amelia',
        arcade: 'Strawberry Arcade',
      },
    },
  },
  sw: {
    langName: 'Kiswahili',
    once: 'Hapo zamani za kale…',
    title: '{name} anatimiza mwaka mmoja',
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
    pages: {
      back: 'Nyumbani',
      schedule: {
        chapter: 'Sura ya kwanza',
        title: 'Ratiba',
        empty: 'Ratiba itawekwa hivi karibuni.',
      },
    },
    admin: {
      signInTitle: 'Kuingia kwa msimamizi',
      email: 'Barua pepe',
      password: 'Nenosiri',
      signIn: 'Ingia',
      signOut: 'Toka',
      signInFailed: 'Barua pepe na nenosiri havilingani.',
      signedInAs: 'Umeingia kama',
      openHost: 'Fungua udhibiti wa mwenyeji',
      nav: {
        guests: 'Wageni',
        approvals: 'Idhini',
        event: 'Sherehe na ratiba',
        memories: 'Kumbukumbu',
        gallery: 'Picha',
        games: 'Michezo',
        scores: 'Alama na vipindi',
      },
      notBuiltYet: 'Haijatengenezwa bado',
      guestsTitle: 'Orodha ya wageni',
      guestsKicker: 'wageni wanatarajiwa',
      searchNames: 'Tafuta majina',
      addGuest: '+ Ongeza mgeni',
      colName: 'Jina (kama mgeni atakavyoandika)',
      colGroup: 'Kundi',
      colGalleryOpened: 'Amefungua picha',
      colUploads: 'Picha zilizowekwa',
      groups: {
        family: 'Familia',
        friends: 'Marafiki',
        neighbours: 'Majirani',
        other: 'Wengine',
      },
      note: 'Dokezo',
      edit: 'Badilisha',
      save: 'Hifadhi',
      cancel: 'Acha',
      remove: 'Ondoa',
      confirmRemove: 'Umwondoe mgeni huyu kwenye orodha?',
      duplicateName:
        '{name} yuko kwenye orodha tayari. Majina yanapaswa kutofautiana ili ukumbi wa picha uweze kumtambua kila mgeni — ongeza jina la pili au herufi ya kwanza.',
      yes: 'Ndiyo',
      no: 'Hapana',
      noGuests: 'Hakuna wageni kwenye orodha bado.',
      loading: 'Inapakia…',
      eventTitle: 'Sherehe na ratiba',
      eventKicker: 'Sherehe moja, safu moja',
      childName: 'Jina la mtoto',
      startsAt: 'Inaanza',
      venueName: 'Mahali',
      city: 'Mji',
      mapUrl: 'Kiungo cha ramani',
      dateLineEn: 'Mstari wa tarehe (Kiingereza)',
      dateLineSw: 'Mstari wa tarehe (Kiswahili)',
      dateLineHelp:
        'Unaonekana chini ya kichwa kwenye ukurasa wa kwanza. Umeandikwa kwa mkono, kwa hiyo ubadilishe mwenyewe kila unapobadilisha saa ya kuanza — hakuna kinachoubadilisha kiotomatiki. Kiswahili huhesabu saa kuanzia asubuhi, ambapo 10:00 am ni "saa nne asubuhi".',
      saved: 'Imehifadhiwa',
      siteBaseUrl: 'Anwani ya tovuti',
      siteBaseUrlHelp:
        'Tovuti itapatikana wapi siku hiyo, mfano https://ourlittleberry.site. Kodi za QR zinazochapishwa zinatokana na hii.',
      scheduleTitle: 'Ratiba',
      scheduleKicker: 'Nini kinatokea lini',
      addScheduleLine: '+ Ongeza mstari',
      colTime: 'Saa',
      colTitleEn: 'Kichwa (Kiingereza)',
      colTitleSw: 'Kichwa (Kiswahili)',
      colDescriptionEn: 'Maelezo (Kiingereza)',
      colDescriptionSw: 'Maelezo (Kiswahili)',
      noScheduleLines: 'Hakuna kitu kwenye ratiba bado.',
      qrTitle: 'Kadi za QR',
      qrKicker: 'Chapisha, kata na uweke sehemu za sherehe',
      qrOpen: 'Chapisha kadi za QR',
      qrPrint: 'Chapisha',
      qrScan: 'Skani ili kufungua',
      qrNeedsAddress:
        'Weka anwani ya tovuti kwanza — kodi zinatokana na hiyo, na kadi iliyochapishwa bila hiyo haiongozi mahali popote.',
      qrTargets: {
        home: 'Ukurasa wa sherehe',
        schedule: 'Ratiba',
        gallery: 'Ukumbi wa picha',
        guestbook: 'Kitabu cha wageni',
        wishes: 'Salamu za heri kwa Amelia',
        arcade: 'Strawberry Arcade',
      },
    },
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
