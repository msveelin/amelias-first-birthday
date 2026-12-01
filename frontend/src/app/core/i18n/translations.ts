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

export interface HostStrings {
  title: string;
  tvConnected: string;
  tvWaiting: string;
  openTv: string;
  nextChanger: string;
  typeName: string;
  register: string;
  nowChanging: string;
  nobodyYet: string;
  start: string;
  resume: string;
  pause: string;
  stopRecord: string;
  reset: string;
  leaderboard: string;
  fastestChangers: string;
  announceFastest: string;
  fastestChanger: string;
  status: {
    ready: string;
    getReady: string;
    running: string;
    paused: string;
    finished: string;
  };
  justNow: string;
  recorded: string;
  undo: string;
  undoRecorded: string;
  confirmUndo: string;
  noAttempts: string;
  waitingForHost: string;
  lostTheTv: string;
  notTheHost: string;
  nameMissing: string;
  noTime: string;
  timeTooLong: string;
}

export interface CharadesStrings {
  /** Category labels, keyed by the code the API uses. */
  categories: {
    baby_things: string;
    animals: string;
    movies: string;
    everyday: string;
    family: string;
    funny: string;
    disney: string;
    tanzanian: string;
    birthday: string;
  };
  difficulties: { easy: string; medium: string; hard: string };
  teams: string;
  editTeams: string;
  timer: string;
  difficulty: string;
  category: string;
  tapCategory: string;
  emptyCategory: string;
  performing: string;
  noTeam: string;
  noPerformer: string;
  phoneWaiting: string;
  phoneHere: string;
  promptSentTo: string;
  promptNotSent: string;
  peek: string;
  hidePeek: string;
  correct: string;
  incorrect: string;
  skip: string;
  nextTeam: string;
  scoreboard: string;
  upNext: string;
  isActing: string;
  noTalking: string;
  timeLeft: string;
  timeUp: string;
  yourTurn: string;
  hideScreen: string;
  waitingForPrompt: string;
  waitingForHost: string;
  yourName: string;
  imActing: string;
  changeName: string;
  taken: string;
  noPrompts: string;
  undoRound: string;
  confirmUndoRound: string;
}

export interface SongsStrings {
  playlist: string;
  songCount: string;
  noSongs: string;
  addSongsWhere: string;
  round: string;
  roundOf: string;
  playClip: string;
  stopClip: string;
  revealTitle: string;
  revealArtist: string;
  guessesFromPhones: string;
  noGuesses: string;
  songTitle: string;
  artistLabel: string;
  whatsTheSong: string;
  whoSingsIt: string;
  sendOurGuess: string;
  guessSent: string;
  shoutItOut: string;
  listening: string;
  listenClosely: string;
  clipOver: string;
  scores: string;
  roundHistory: string;
  nobody: string;
  notPlayedYet: string;
  teamPhones: string;
  noPhones: string;
  played: string;
  nowPlaying: string;
  titlePart: string;
  artistPart: string;
  points: string;
  award: string;
  wrong: string;
  unmark: string;
  embedOk: string;
  embedBlocked: string;
  embedUnknown: string;
  clipBlocked: string;
  youtubeUnreachable: string;
  pickYourTeam: string;
  changeTeam: string;
  waitingForRound: string;
  answered: string;
}

/**
 * The arcade (screens A1 to A8) and Berry Match (A2).
 *
 * The seven game names are not here: a game's name is its name, like a song's
 * (see 0006-youtube-clips.md). Everything said *about* a game is.
 */
/**
 * Screen A3's own strings.
 *
 * A block rather than thirteen more keys on `ArcadeStrings`, so it is obvious
 * which screen each one belongs to and a game that goes away takes its copy
 * with it.
 */
export interface DinoStrings {
  tapToJump: string;
  strawberryCount: string;
  endedBasket: string;
  endedMushroom: string;
  /** One of them, because "1 strawberries" is not a sentence. */
  berryOne: string;
  berries: string;
  andGolden: string;
  bestToday: string;
  runAgain: string;
  highScores: string;
  savedAs: string;
  changeName: string;
  back: string;
  loading: string;
  trouble: string;
}

export interface ArcadeStrings {
  intro: string;
  types: { party: string; solo: string; hunt: string; group: string };
  /** One line per game, in the order of the design's A1 list. */
  blurbs: string[];
  hostRuns: string;
  comingSoon: string;
  exit: string;
  soundOn: string;
  soundOff: string;
  level: string;
  score: string;
  goal: string;
  moves: string;
  howToPlay: string;
  jamSplash: string;
  daisyBurst: string;
  goldenBerry: string;
  chainToast: string;
  shuffled: string;
  levelDone: string;
  outOfMoves: string;
  yourScore: string;
  playAgain: string;
  nextLevel: string;
  backToArcade: string;
  saveScore: string;
  yourName: string;
  save: string;
  saved: string;
  bestRuns: string;
  noRuns: string;
  reachedGoal: string;
  loadingLevels: string;
  noLevels: string;
  dino: DinoStrings;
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
  host: HostStrings;
  charades: CharadesStrings;
  songs: SongsStrings;
  arcade: ArcadeStrings;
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
    host: {
      title: 'Host controls',
      tvConnected: 'TV connected',
      tvWaiting: 'Waiting for the TV',
      openTv: 'Open TV display',
      nextChanger: 'Next participant or team',
      typeName: 'Type a name',
      register: 'Register',
      nowChanging: 'Now changing',
      nobodyYet: 'Nobody yet',
      start: 'Start',
      resume: 'Resume',
      pause: 'Pause',
      stopRecord: 'Stop & record',
      reset: 'Reset',
      leaderboard: 'Leaderboard',
      fastestChangers: 'Fastest changers',
      announceFastest: 'Announce fastest changer on TV',
      fastestChanger: 'Fastest nappy changer',
      status: {
        ready: 'Ready',
        getReady: 'Get ready',
        running: 'Running',
        paused: 'Paused',
        finished: 'Finished',
      },
      justNow: 'just now',
      recorded: 'Recorded',
      undo: 'Undo',
      undoRecorded: 'Undo that',
      confirmUndo: 'Take this time off the board?',
      noAttempts: 'Nobody has had a go yet.',
      waitingForHost: 'Waiting for the host',
      lostTheTv: 'Lost the TV. Trying to reconnect…',
      notTheHost: 'Sign in again — the TV is not taking instructions from this screen.',
      nameMissing: 'Type who is changing before you record the time.',
      noTime: 'The stopwatch never ran.',
      timeTooLong: 'That stopwatch was left running. Record it by hand instead.',
    },
    charades: {
      categories: {
        baby_things: 'Baby things',
        animals: 'Animals',
        movies: 'Movies',
        everyday: 'Everyday',
        family: 'Family',
        funny: 'Funny',
        disney: 'Disney',
        tanzanian: 'Tanzanian culture',
        birthday: 'Birthday',
      },
      difficulties: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
      teams: 'Teams',
      editTeams: 'Edit teams',
      timer: 'Timer',
      difficulty: 'Difficulty',
      category: 'Category',
      tapCategory: 'Pick one to start the round',
      emptyCategory: 'Nothing left in this one at this difficulty',
      performing: 'performing',
      noTeam: 'Pick a team',
      noPerformer: 'Nobody has claimed a phone',
      phoneWaiting: 'No phone',
      phoneHere: "{name}'s phone",
      promptSentTo: 'Prompt sent to {name}',
      promptNotSent: 'Pick a category to send a prompt',
      peek: 'Peek',
      hidePeek: 'Hide',
      correct: 'Correct +1',
      incorrect: 'Incorrect',
      skip: 'Skip prompt',
      nextTeam: 'Next team',
      scoreboard: 'Scoreboard',
      upNext: 'Up next: {team}',
      isActing: '{name} is acting',
      noTalking: 'No talking! Category: {category}',
      timeLeft: 'Time left',
      timeUp: "Time's up",
      yourTurn: 'Your turn, {name}. Shh!',
      hideScreen: 'Hide this screen from your team',
      waitingForPrompt: 'Waiting for your prompt…',
      waitingForHost: 'Waiting for the host',
      yourName: 'Your name',
      imActing: "I'm the one acting",
      changeName: 'Change name',
      taken: 'Another phone has taken over. Claim it again if that was a mistake.',
      noPrompts: 'There are no prompts left in that category at that difficulty.',
      undoRound: 'Undo that round',
      confirmUndoRound: 'Take that round off the scoreboard?',
    },
    songs: {
      playlist: 'Playlist',
      songCount: '{n} songs',
      noSongs: 'No songs yet. Which fifteen to use is still an open question.',
      addSongsWhere: 'Add them in the Django admin, then run the clip check here.',
      round: 'Round {n}',
      roundOf: 'Round {n} of {total}',
      playClip: 'Play clip',
      stopClip: 'Stop clip',
      revealTitle: 'Reveal title',
      revealArtist: 'Reveal artist',
      guessesFromPhones: 'Guesses from phones',
      noGuesses: 'Nothing in yet.',
      songTitle: 'Song title',
      artistLabel: 'Artist',
      whatsTheSong: "What's the song?",
      whoSingsIt: 'Who sings it?',
      sendOurGuess: 'Send our guess',
      guessSent: 'Sent. Change it and send again if you think of something better.',
      shoutItOut: 'Or shout it out. The host marks it either way.',
      listening: 'Listening…',
      listenClosely: 'Listen closely…',
      clipOver: 'That was the clip',
      scores: 'Scores',
      roundHistory: 'Round history',
      nobody: 'nobody',
      notPlayedYet: 'not played yet',
      teamPhones: 'Team phones: {n}',
      noPhones: 'No team phones',
      played: 'Played',
      nowPlaying: 'Now',
      titlePart: 'title',
      artistPart: 'artist',
      points: '{n} pts',
      award: '+{n}',
      wrong: 'Wrong',
      unmark: 'Unmark',
      embedOk: 'Plays here',
      embedBlocked: 'Will not play here',
      embedUnknown: 'Not checked',
      clipBlocked: 'That one will not play in an embedded player. Pick another video of it.',
      youtubeUnreachable: 'YouTube did not load. Check this laptop is online before the party.',
      pickYourTeam: 'Which team are you on?',
      changeTeam: 'Change team',
      waitingForRound: 'Waiting for the next song…',
      answered: 'answered',
    },
    arcade: {
      intro:
        'Seven games. Three are run by the host on the big screen; the rest you play here, on your own phone.',
      types: { party: 'Party', solo: 'Solo', hunt: 'Hunt', group: 'Group' },
      blurbs: [
        "Race to change the doll's nappy against the clock",
        'Act it out, no talking, your team guesses',
        'Name the title or artist from a short clip',
        'Swap berries, make lines, set off cascades',
        'Jump the garden obstacles, collect berries',
        'Five photo missions around the party',
        'Phone on your forehead, guess from clues',
      ],
      hostRuns: 'The host runs this one',
      comingSoon: 'Not ready yet',
      exit: 'Exit',
      soundOn: 'Sound on',
      soundOff: 'Sound off',
      level: 'Level {n}',
      score: 'Score',
      goal: 'Goal',
      moves: 'Moves',
      howToPlay: 'Swap two berries that touch. Three in a line clears them.',
      jamSplash: 'Jam Splash · 4 in a line',
      daisyBurst: 'Daisy Burst · L or T',
      goldenBerry: 'Golden Berry · 5 in a line',
      chainToast: 'Chain ×{n}! +{points}',
      shuffled: 'No moves left — the tray was shuffled',
      levelDone: 'Level {n} done!',
      outOfMoves: 'Out of moves',
      yourScore: 'Your score',
      playAgain: 'Play again',
      nextLevel: 'Next level',
      backToArcade: 'Back to the arcade',
      saveScore: 'Put it on the board',
      yourName: 'Your name',
      save: 'Save my score',
      saved: 'Saved',
      bestRuns: 'Best runs',
      noRuns: 'Nobody has played this level yet.',
      reachedGoal: 'made the goal',
      loadingLevels: 'Setting out the tray…',
      noLevels: 'No levels have been set up yet.',
      dino: {
        tapToJump: 'Tap anywhere to jump. One jump at a time.',
        strawberryCount: 'Strawberries picked',
        endedBasket: 'Oops, a basket!',
        endedMushroom: 'Oops, a mushroom!',
        berryOne: '1 strawberry',
        berries: '{n} strawberries',
        andGolden: '{n} golden',
        bestToday: 'Best today {score} ({name})',
        runAgain: 'Run again',
        highScores: 'High scores',
        savedAs: 'Saved as {name}',
        changeName: 'Not you?',
        back: 'Back',
        loading: 'Growing the garden…',
        trouble: 'The garden could not be reached. Try again in a moment.',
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
    host: {
      title: 'Vidhibiti vya mwenyeji',
      tvConnected: 'TV imeunganishwa',
      tvWaiting: 'Inasubiri TV',
      openTv: 'Fungua onyesho la TV',
      nextChanger: 'Mshiriki au timu inayofuata',
      typeName: 'Andika jina',
      register: 'Sajili',
      nowChanging: 'Anabadilisha sasa',
      nobodyYet: 'Hakuna mtu bado',
      start: 'Anza',
      resume: 'Endelea',
      pause: 'Simamisha',
      stopRecord: 'Komesha na hifadhi',
      reset: 'Anzisha upya',
      leaderboard: 'Jedwali la matokeo',
      fastestChangers: 'Waliobadilisha haraka',
      announceFastest: 'Tangaza bingwa kwenye TV',
      fastestChanger: 'Bingwa wa kubadilisha nepi',
      status: {
        ready: 'Tayari',
        getReady: 'Jiandae',
        running: 'Inaendelea',
        paused: 'Imesimama',
        finished: 'Imekamilika',
      },
      justNow: 'sasa hivi',
      recorded: 'Imehifadhiwa',
      undo: 'Tengua',
      undoRecorded: 'Tengua hiyo',
      confirmUndo: 'Ondoa muda huu kwenye jedwali?',
      noAttempts: 'Hakuna aliyejaribu bado.',
      waitingForHost: 'Inasubiri mwenyeji',
      lostTheTv: 'Imekatika kutoka TV. Inajaribu kuunganisha tena…',
      notTheHost: 'Ingia tena — TV haichukui maagizo kutoka skrini hii.',
      nameMissing: 'Andika jina la anayebadilisha kabla ya kuhifadhi muda.',
      noTime: 'Saa haikuwahi kufanya kazi.',
      timeTooLong: 'Saa iliachwa inakimbia. Hifadhi muda huo kwa mkono.',
    },
    charades: {
      categories: {
        baby_things: 'Vitu vya mtoto',
        animals: 'Wanyama',
        movies: 'Filamu',
        everyday: 'Ya kila siku',
        family: 'Familia',
        funny: 'Vichekesho',
        disney: 'Disney',
        tanzanian: 'Utamaduni wa Tanzania',
        birthday: 'Siku ya kuzaliwa',
      },
      difficulties: { easy: 'Rahisi', medium: 'Wastani', hard: 'Ngumu' },
      teams: 'Timu',
      editTeams: 'Badilisha timu',
      timer: 'Muda',
      difficulty: 'Ugumu',
      category: 'Aina',
      tapCategory: 'Chagua moja kuanza raundi',
      emptyCategory: 'Hamna kilichobaki katika hii kwa ugumu huu',
      performing: 'inaigiza',
      noTeam: 'Chagua timu',
      noPerformer: 'Hakuna aliyechukua simu',
      phoneWaiting: 'Hakuna simu',
      phoneHere: 'Simu ya {name}',
      promptSentTo: 'Maelekezo yamepelekwa kwa {name}',
      promptNotSent: 'Chagua aina ili kupeleka maelekezo',
      peek: 'Chungulia',
      hidePeek: 'Ficha',
      correct: 'Sahihi +1',
      incorrect: 'Si sahihi',
      skip: 'Ruka maelekezo',
      nextTeam: 'Timu inayofuata',
      scoreboard: 'Jedwali la matokeo',
      upNext: 'Inayofuata: {team}',
      isActing: '{name} anaigiza',
      noTalking: 'Hakuna kuzungumza! Aina: {category}',
      timeLeft: 'Muda uliobaki',
      timeUp: 'Muda umeisha',
      yourTurn: 'Ni zamu yako, {name}. Nyamaza!',
      hideScreen: 'Ficha skrini hii kwa timu yako',
      waitingForPrompt: 'Inasubiri maelekezo yako…',
      waitingForHost: 'Inasubiri mwenyeji',
      yourName: 'Jina lako',
      imActing: 'Mimi ndiye ninayeigiza',
      changeName: 'Badilisha jina',
      taken: 'Simu nyingine imechukua nafasi. Chukua tena kama ilikuwa kosa.',
      noPrompts: 'Hakuna maelekezo yaliyobaki katika aina hiyo kwa ugumu huo.',
      undoRound: 'Tengua raundi hiyo',
      confirmUndoRound: 'Ondoa raundi hiyo kwenye jedwali?',
    },
    songs: {
      playlist: 'Orodha ya nyimbo',
      songCount: 'Nyimbo {n}',
      noSongs: 'Hakuna nyimbo bado. Kuchagua nyimbo kumi na tano ni swali ambalo bado liko wazi.',
      addSongsWhere: 'Ziongeze kwenye Django admin, kisha fanya ukaguzi hapa.',
      round: 'Raundi {n}',
      roundOf: 'Raundi {n} kati ya {total}',
      playClip: 'Piga kipande',
      stopClip: 'Simamisha kipande',
      revealTitle: 'Onyesha jina la wimbo',
      revealArtist: 'Onyesha mwimbaji',
      guessesFromPhones: 'Majibu kutoka kwa simu',
      noGuesses: 'Hakuna kitu bado.',
      songTitle: 'Jina la wimbo',
      artistLabel: 'Mwimbaji',
      whatsTheSong: 'Wimbo ni upi?',
      whoSingsIt: 'Nani anauimba?',
      sendOurGuess: 'Tuma jibu letu',
      guessSent: 'Imetumwa. Badilisha na tuma tena ikiwa unapata jibu bora.',
      shoutItOut: 'Au piga kelele. Mwenyeji atasahihisha vyovyote.',
      listening: 'Tunasikiliza…',
      listenClosely: 'Sikiliza kwa makini…',
      clipOver: 'Hicho ndicho kipande',
      scores: 'Matokeo',
      roundHistory: 'Historia ya raundi',
      nobody: 'hakuna mtu',
      notPlayedYet: 'haijapigwa bado',
      teamPhones: 'Simu za timu: {n}',
      noPhones: 'Hakuna simu za timu',
      played: 'Imepigwa',
      nowPlaying: 'Sasa',
      titlePart: 'jina',
      artistPart: 'mwimbaji',
      points: 'pointi {n}',
      award: '+{n}',
      wrong: 'Si sahihi',
      unmark: 'Ondoa alama',
      embedOk: 'Inapigwa hapa',
      embedBlocked: 'Haitapigwa hapa',
      embedUnknown: 'Haijakaguliwa',
      clipBlocked: 'Hiyo haitapigwa kwenye kipengele cha video. Chagua video nyingine ya wimbo huo.',
      youtubeUnreachable: 'YouTube haikufunguka. Hakikisha laptop hii iko mtandaoni kabla ya sherehe.',
      pickYourTeam: 'Uko timu gani?',
      changeTeam: 'Badilisha timu',
      waitingForRound: 'Inasubiri wimbo unaofuata…',
      answered: 'wamejibu',
    },
    arcade: {
      intro:
        'Michezo saba. Mitatu inaongozwa na mwenyeji kwenye skrini kubwa; mingine unaicheza hapa, kwenye simu yako.',
      types: { party: 'Sherehe', solo: 'Peke yako', hunt: 'Utafutaji', group: 'Kikundi' },
      blurbs: [
        'Shindana kubadilisha nepi ya mwanasesere kwa muda',
        'Igiza bila kusema, timu yako ikisie',
        'Taja jina la wimbo au mwimbaji kutoka kipande kifupi',
        'Badilisha matunda, tengeneza mistari, anzisha mfululizo',
        'Rukia vizuizi vya bustani, kusanya matunda',
        'Misheni tano za picha kwenye sherehe',
        'Simu kwenye paji la uso, kisia kutoka vidokezo',
      ],
      hostRuns: 'Mchezo huu unaongozwa na mwenyeji',
      comingSoon: 'Haujakamilika',
      exit: 'Toka',
      soundOn: 'Sauti iko',
      soundOff: 'Sauti imezimwa',
      level: 'Ngazi {n}',
      score: 'Alama',
      goal: 'Lengo',
      moves: 'Hatua',
      howToPlay: 'Badilisha matunda mawili yanayogusana. Matatu mstarini yanaondoka.',
      jamSplash: 'Jam Splash · manne mstarini',
      daisyBurst: 'Daisy Burst · umbo la L au T',
      goldenBerry: 'Golden Berry · matano mstarini',
      chainToast: 'Mfululizo ×{n}! +{points}',
      shuffled: 'Hakuna hatua iliyobaki — matunda yamechanganywa',
      levelDone: 'Ngazi {n} imekamilika!',
      outOfMoves: 'Hatua zimeisha',
      yourScore: 'Alama zako',
      playAgain: 'Cheza tena',
      nextLevel: 'Ngazi inayofuata',
      backToArcade: 'Rudi kwenye arcade',
      saveScore: 'Iweke kwenye ubao',
      yourName: 'Jina lako',
      save: 'Hifadhi alama zangu',
      saved: 'Imehifadhiwa',
      bestRuns: 'Alama bora',
      noRuns: 'Hakuna aliyecheza ngazi hii bado.',
      reachedGoal: 'alifikia lengo',
      loadingLevels: 'Inatandaza trei…',
      noLevels: 'Hakuna ngazi zilizowekwa bado.',
      dino: {
        tapToJump: 'Gusa mahali popote ili kuruka. Ruka moja kwa wakati.',
        strawberryCount: 'Matunda yaliyochumwa',
        endedBasket: 'Pole, kikapu!',
        endedMushroom: 'Pole, uyoga!',
        berryOne: 'tunda 1',
        berries: 'matunda {n}',
        andGolden: '{n} ya dhahabu',
        bestToday: 'Bora leo {score} ({name})',
        runAgain: 'Kimbia tena',
        highScores: 'Alama za juu',
        savedAs: 'Imehifadhiwa kama {name}',
        changeName: 'Si wewe?',
        back: 'Nyuma',
        loading: 'Inaotesha bustani…',
        trouble: 'Bustani haikupatikana. Jaribu tena baada ya muda.',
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
