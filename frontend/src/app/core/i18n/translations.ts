import { IconName } from '../../shared/icon/icon';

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

export interface HuntStrings {
  /** Screen A6, on a guest's own phone. */
  title: string;
  chapter: string;
  intro: string;
  playingAs: string;
  playingFor: string;
  onMyOwn: string;
  chooseTeam: string;
  notYou: string;
  yourName: string;
  start: string;
  points: string;
  progress: string;
  statusTodo: string;
  statusWaiting: string;
  statusApproved: string;
  statusRejected: string;
  takePhoto: string;
  retake: string;
  sending: string;
  sent: string;
  waitingNote: string;
  rejectedNote: string;
  noMissions: string;
  loading: string;
  trouble: string;
  /** The upload refusals the server answers with, by its own code. */
  tooBig: string;
  notAnImage: string;
  imageTooLarge: string;
  nameMissing: string;

  /** Screen H4, the host's review grid. */
  reviewTitle: string;
  waitingPill: string;
  approvedPill: string;
  rejectedPill: string;
  approve: string;
  reject: string;
  remove: string;
  confirmRemove: string;
  queueClear: string;
  submittedBy: string;
  announceWinner: string;
  stopAnnouncing: string;
  nobodyYet: string;

  /** Screen T4, the television. */
  tvTitle: string;
  leaderboard: string;
  joinLine: string;
  noPhotosYet: string;
  winnerIs: string;
}

/**
 * The homepage's "the day itself" band (FR-W1).
 *
 * Labels only. Every value a guest reads here — the date line, the venue, the
 * map — comes from the event row an admin edits (FR-A5), so the copy below
 * never states a time or a place except as the last-resort fallback.
 */
export interface DetailsStrings {
  kicker: string;
  title: string;
  note: string;
  whenLabel: string;
  whereLabel: string;
  dressLabel: string;
  bringLabel: string;
  dress: string;
  bring: string;
  openMap: string;
  /** Shown only when the event row has no venue yet. */
  placeFallback: string;
  scheduleLink: string;
}

/** The homepage's "things to do" band: the party's games and the keepsake. */
export interface ActivitiesStrings {
  kicker: string;
  title: string;
  description: string;
  keepsakeHeading: string;
}

/** The last page: the note that thanks a guest for coming. */
export interface ThanksStrings {
  kicker: string;
  title: string;
  body: string;
  signoff: string;
}

export interface HeadsUpStrings {
  /** The ten chips on screen A4, keyed by the code the API uses. */
  categories: {
    baby_things: string;
    animals: string;
    food: string;
    cartoons: string;
    tanzania: string;
    family: string;
    everyday: string;
    funny: string;
    music: string;
    birthday: string;
  };
  difficulties: { easy: string; medium: string; hard: string };
  kicker: string;
  title: string;
  category: string;
  level: string;
  round: string;
  seconds: string;
  tiltDown: string;
  tiltDownWhat: string;
  tiltUp: string;
  tiltUpWhat: string;
  allowAndStart: string;
  startWithButtons: string;
  noSensor: string;
  motionRefused: string;
  getReady: string;
  turnSideways: string;
  pass: string;
  gotIt: string;
  stop: string;
  timesUp: string;
  /** When the player ended the round themselves, which is not the clock. */
  roundOver: string;
  /** The two halves of "5 correct − 2 passes", each with its own singular. */
  correctOne: string;
  correctMany: string;
  passOne: string;
  passMany: string;
  gotItList: string;
  passedList: string;
  nextPlayer: string;
  leaderboard: string;
  backToSetup: string;
  yourName: string;
  save: string;
  savedAs: string;
  notYou: string;
  noWords: string;
  emptyCategory: string;
  loading: string;
  trouble: string;
  noRounds: string;
}

export interface KeepsakeStrings {
  /** W3 — the memory timeline. */
  memoriesChapter: string;
  memoriesTitle: string;
  memoriesEmpty: string;

  /** W4 — the gallery name check, and W5 — the gallery. */
  galleryChapter: string;
  galleryTitle: string;
  galleryGateTitle: string;
  galleryGateBody: string;
  yourName: string;
  namePlaceholder: string;
  openGallery: string;
  nameNotFound: string;
  greeting: string;
  albumAll: string;
  albumFirstYear: string;
  albumPartyDay: string;
  albumPhotoHunt: string;
  addPhotos: string;
  sending: string;
  waitingOne: string;
  waitingMany: string;
  galleryEmpty: string;
  notYou: string;
  /** Upload refusals, by the server's own code. */
  tooBig: string;
  notAnImage: string;
  imageTooLarge: string;

  /** W6 — the guestbook. */
  guestbookChapter: string;
  guestbookTitle: string;
  signName: string;
  signMessage: string;
  sign: string;
  signed: string;
  guestbookEmpty: string;

  /** W7 — predictions. */
  predictionsChapter: string;
  predictionsTitle: string;
  predictionsIntro: string;
  seal: string;
  sealed: string;
  openedAt18: string;
  predictionsEmpty: string;
  nothingAnswered: string;

  /** W8 — birthday wishes. */
  wishesChapter: string;
  wishesTitle: string;
  wishPlaceholder: string;
  sendWish: string;
  wishSent: string;
  wishSentBody: string;
  theWall: string;
  wishesEmpty: string;

  /** Shared. */
  waitingForApproval: string;
  loading: string;
  trouble: string;
  nameMissing: string;
  messageMissing: string;
}

export interface ApprovalStrings {
  kicker: string;
  title: string;
  all: string;
  guestbook: string;
  wishes: string;
  predictions: string;
  photos: string;
  approve: string;
  reject: string;
  queueClear: string;
  showRejected: string;
  showWaiting: string;
  kinds: { guestbook: string; wish: string; prediction: string; photo: string };
}

export interface GamesConfigStrings {
  title: string;
  tabs: {
    songs: string;
    charades: string;
    headsUp: string;
    missions: string;
    levels: string;
    teams: string;
  };
  manageIn: string;
  openAdmin: string;
  count: string;
  colText: string;
  colTextSw: string;
  colCategory: string;
  colDifficulty: string;
  colPoints: string;
  colActive: string;
  colName: string;
  colOrder: string;
  colGoal: string;
  colMoves: string;
  colKinds: string;
  colLevel: string;
  colYoutube: string;
  colStart: string;
  colClip: string;
  add: string;
  save: string;
  cancel: string;
  remove: string;
  confirmRemove: string;
  empty: string;
}

export interface AdminMemoryStrings {
  title: string;
  kicker: string;
  add: string;
  edit: string;
  remove: string;
  confirmRemove: string;
  empty: string;
  ageLabel: string;
  ageLabelSw: string;
  happenedOn: string;
  titleEn: string;
  titleSw: string;
  captionEn: string;
  captionSw: string;
  photo: string;
  photoHelp: string;
  replacePhoto: string;
  published: string;
  publishedHelp: string;
  save: string;
  cancel: string;
  saving: string;
  noPhoto: string;
  draft: string;
}

export interface AdminGalleryStrings {
  title: string;
  kicker: string;
  all: string;
  waiting: string;
  approved: string;
  rejected: string;
  albumAll: string;
  albumFirstYear: string;
  albumPartyDay: string;
  addPhotos: string;
  addedBy: string;
  uploadName: string;
  uploadNameHelp: string;
  uploadAlbum: string;
  uploading: string;
  approve: string;
  reject: string;
  remove: string;
  confirmRemove: string;
  empty: string;
  openFull: string;
  huntNote: string;
  /** The state of one photo, as a word. The pills above carry a count too. */
  stateWaiting: string;
  stateApproved: string;
  stateRejected: string;
}

export interface Strings {
  langName: string;
  /** `title` carries a `{name}` token, filled from the event row (FR-A5). */
  once: string;
  title: string;
  when: string;
  turn: string;
  /** The cute note under the title, inside the hero card. */
  heroNote: string;
  /**
   * What a screen reader hears in place of the hero mosaic. The tiles
   * themselves are decoration and are hidden from it.
   */
  heroPhotosLabel: string;
  countdownUnits: [string, string, string, string];
  details: DetailsStrings;
  activities: ActivitiesStrings;
  thanks: ThanksStrings;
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
  hunt: HuntStrings;
  headsUp: HeadsUpStrings;
  keepsakes: KeepsakeStrings;
  approvals: ApprovalStrings;
  gamesConfig: GamesConfigStrings;
  adminMemories: AdminMemoryStrings;
  adminGallery: AdminGalleryStrings;
  admin: AdminStrings;
}

export const TRANSLATIONS: Record<Lang, Strings> = {
  en: {
    langName: 'English',
    once: 'Once upon a time…',
    title: "{name}'s Berry First Birthday",
    when: 'Saturday 12 December · 1:00 pm – 4:00 pm · Arusha',
    turn: 'Turn the page',
    heroNote:
      'One whole year of tiny socks, sticky fingers and the loudest laugh in the house. ' +
      'Come and eat cake with us.',
    heroPhotosLabel: "Photographs from Amelia's first year",
    countdownUnits: ['days', 'hrs', 'min', 'sec'],
    details: {
      kicker: 'Before you come',
      title: 'The day itself',
      note: 'Everything you need to find us.',
      whenLabel: 'When',
      whereLabel: 'Where',
      dressLabel: 'What to wear',
      bringLabel: 'What to bring',
      dress: 'Berry red, soft pink, or whatever your little one will sit still in.',
      bring:
        'Just yourselves. If you would like to leave something, a note in the guestbook ' +
        'is the gift we will keep.',
      openMap: 'Open the map',
      placeFallback: 'Arusha',
      scheduleLink: 'See the day hour by hour',
    },
    activities: {
      kicker: 'At the party',
      title: 'Things to do',
      description:
        'There is a game for every age at this party, and a quieter corner of the site ' +
        'for whoever would rather sit down with a slice of cake.',
      keepsakeHeading: 'For the keepsake book',
    },
    thanks: {
      kicker: 'The last page',
      title: 'Thank you for coming',
      body:
        'Amelia will not remember this day — but we will, and one day she will see these ' +
        'photographs and know how many people showed up for her. Thank you for giving us ' +
        'your Sunday, finding the place and filling the garden with noise. It means ' +
        'everything to us that you said yes.',
      signoff: "With all our love, Amelia's family",
    },
    chapters: [
      {
        kicker: 'Chapter one',
        title: 'The big day',
        description: "What's happening at the party, hour by hour.",
        links: [{ label: 'Schedule', path: '/schedule' }],
      },
      {
        kicker: 'Chapter two',
        title: 'Her first year',
        description: 'A year of little moments, in photos.',
        links: [
          { label: 'Memory timeline', path: '/memories' },
          { label: 'Gallery', path: '/gallery' },
        ],
      },
      {
        kicker: 'Chapter three',
        title: 'Words for Amelia',
        description: 'Leave a note, a wish or a guess about her future.',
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
    hunt: {
      title: 'Photo hunt',
      chapter: 'Berry photo hunt',
      intro: 'Five things to photograph. The host checks each one.',
      playingAs: 'Playing as {name}',
      playingFor: 'Playing for {team}',
      onMyOwn: 'On my own',
      chooseTeam: 'Who are you playing for?',
      notYou: 'Not you?',
      yourName: 'Your name',
      start: 'Start hunting',
      points: '{n} pts',
      progress: '{approved} approved · {waiting} waiting for the host · {togo} to go',
      statusTodo: 'Take photo',
      statusWaiting: 'Waiting',
      statusApproved: 'Approved',
      statusRejected: 'Try again',
      takePhoto: 'Take photo',
      retake: 'Try again',
      sending: 'Sending…',
      sent: 'Sent to the host',
      waitingNote: 'The host will check it and put it on the big screen.',
      rejectedNote: 'Not quite — have another go at this one.',
      noMissions: 'The hunt has not been set up yet.',
      loading: 'Loading the hunt…',
      trouble: 'The hunt cannot be reached. Try again in a moment.',
      tooBig: 'That photo is too large. Try again with a smaller one.',
      notAnImage: 'That file is not a photo.',
      imageTooLarge: 'That photo has too many pixels to use.',
      nameMissing: 'Type your name so the host knows whose photo it is.',

      reviewTitle: 'Photo hunt',
      waitingPill: 'Waiting · {n}',
      approvedPill: 'Approved · {n}',
      rejectedPill: 'Rejected · {n}',
      approve: 'Approve',
      reject: 'Reject',
      remove: 'Delete',
      confirmRemove: 'Delete this photo for good?',
      queueClear: 'Nothing waiting. Approved photos are on the TV.',
      submittedBy: '{name} · {time}',
      announceWinner: 'Announce winner',
      stopAnnouncing: 'Stop announcing',
      nobodyYet: 'No photos approved yet.',

      tvTitle: 'Berry Photo Hunt',
      leaderboard: 'Leaderboard',
      joinLine: 'Scan the QR code by the cake table to join',
      noPhotosYet: 'The first approved photo goes here',
      winnerIs: '{name} wins the photo hunt!',
    },
    headsUp: {
      categories: {
        baby_things: 'Baby things',
        animals: 'Animals',
        food: 'Food',
        cartoons: 'Disney & cartoons',
        tanzania: 'Tanzania',
        family: 'Family',
        everyday: 'Everyday life',
        funny: 'Funny situations',
        music: 'Music',
        birthday: 'Birthday theme',
      },
      difficulties: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
      kicker: 'Phone on your forehead',
      title: 'Berry Heads Up',
      category: 'Category',
      level: 'Level',
      round: 'Round',
      seconds: '{n} s',
      tiltDown: 'Tilt down',
      tiltDownWhat: 'got it, +1',
      tiltUp: 'Tilt up',
      tiltUpWhat: 'pass, −1',
      allowAndStart: 'Allow motion & start',
      startWithButtons: 'Start with buttons',
      noSensor: "No motion sensor? You'll get on-screen buttons.",
      motionRefused: 'No motion on this phone — use the buttons instead.',
      getReady: 'On your forehead!',
      turnSideways: 'Turn the phone sideways',
      pass: 'Pass',
      gotIt: 'Got it',
      stop: 'End round',
      timesUp: "Time's up!",
      roundOver: 'Round over',
      correctOne: '1 correct',
      correctMany: '{n} correct',
      passOne: '1 pass',
      passMany: '{n} passes',
      gotItList: 'Got it',
      passedList: 'Passed',
      nextPlayer: 'Next player',
      leaderboard: 'Leaderboard',
      backToSetup: 'Back',
      yourName: 'Your name',
      save: 'Save my round',
      savedAs: 'Saved as {name}',
      notYou: 'Not you?',
      noWords: 'There are no words to play with yet.',
      emptyCategory: 'Nothing in this one yet',
      loading: 'Getting the words…',
      trouble: 'The game cannot be reached. Try again in a moment.',
      noRounds: 'Nobody has played yet.',
    },
    keepsakes: {
      memoriesChapter: 'Chapter two',
      memoriesTitle: 'Her first year',
      memoriesEmpty: 'The timeline is still being written.',

      galleryChapter: 'Chapter two',
      galleryTitle: 'Gallery',
      galleryGateTitle: "These photos are for Amelia's guests",
      galleryGateBody: 'Type your name as it is on the guest list to open the gallery.',
      yourName: 'Your name',
      namePlaceholder: 'e.g. Neema Mushi',
      openGallery: 'Open the gallery',
      nameNotFound:
        "We couldn't find that name. Try your full name, or ask Amelia's parents to add you.",
      greeting: 'Hi, {name}',
      albumAll: 'All',
      albumFirstYear: 'First year',
      albumPartyDay: 'Party day',
      albumPhotoHunt: 'Photo hunt',
      addPhotos: '+ Add your photos',
      sending: 'Sending…',
      waitingOne: '1 of your photos is waiting for approval',
      waitingMany: '{n} of your photos are waiting for approval',
      galleryEmpty: 'No photos here yet. Add the first one.',
      notYou: 'Not you?',
      tooBig: 'That photo is too large. Try again with a smaller one.',
      notAnImage: 'That file is not a photo.',
      imageTooLarge: 'That photo has too many pixels to use.',

      guestbookChapter: 'Chapter three',
      guestbookTitle: 'Guestbook',
      signName: 'Your name',
      signMessage: 'Write a note for Amelia to read one day…',
      sign: 'Sign the guestbook',
      signed: 'Signed. Thank you!',
      guestbookEmpty: 'Be the first to sign it.',

      predictionsChapter: 'Chapter three',
      predictionsTitle: 'Predictions',
      predictionsIntro: 'Guess who Amelia will grow up to be.',
      seal: 'Seal my predictions',
      sealed: 'Sealed. Thank you!',
      openedAt18: "We'll open them on her 18th birthday",
      predictionsEmpty: 'No questions yet.',
      nothingAnswered: 'Answer at least one question first.',

      wishesChapter: 'Chapter three',
      wishesTitle: 'Birthday wishes',
      wishPlaceholder: 'A line for Amelia…',
      sendWish: 'Send my wish',
      wishSent: 'Wish sent!',
      wishSentBody: "It will appear on the wall once it's approved.",
      theWall: 'The wishing wall',
      wishesEmpty: 'The wall is waiting for its first wish.',

      waitingForApproval: 'Waiting for approval',
      loading: 'Loading…',
      trouble: 'That could not be reached. Try again in a moment.',
      nameMissing: 'Type your name.',
      messageMissing: 'Write something first.',
    },
    approvals: {
      kicker: 'Nothing shows until you approve it',
      title: 'Approvals',
      all: 'All · {n}',
      guestbook: 'Guestbook',
      wishes: 'Wishes',
      predictions: 'Predictions',
      photos: 'Photos',
      approve: 'Approve',
      reject: 'Reject',
      queueClear: 'Nothing waiting. Everything guests have sent is decided.',
      showRejected: 'Show rejected',
      showWaiting: 'Show waiting',
      kinds: {
        guestbook: 'Guestbook',
        wish: 'Wish',
        prediction: 'Prediction',
        photo: 'Photo',
      },
    },
    gamesConfig: {
      title: 'Games',
      tabs: {
        songs: 'Songs',
        charades: 'Charades prompts',
        headsUp: 'Heads Up words',
        missions: 'Hunt missions',
        levels: 'Berry Match levels',
        teams: 'Teams',
      },
      manageIn: 'This list is edited in the Django admin for now.',
      openAdmin: 'Open in Django admin',
      count: '{n} rows',
      colText: 'English',
      colTextSw: 'Swahili',
      colCategory: 'Category',
      colDifficulty: 'Level',
      colPoints: 'Points',
      colActive: 'On',
      colName: 'Name',
      colOrder: 'Order',
      colGoal: 'Goal',
      colMoves: 'Moves',
      colKinds: 'Berry kinds',
      colLevel: 'Level',
      colYoutube: 'YouTube id',
      colStart: 'Start',
      colClip: 'Clip',
      add: '+ Add',
      save: 'Save',
      cancel: 'Cancel',
      remove: 'Remove',
      confirmRemove: 'Remove this row?',
      empty: 'Nothing here yet.',
    },
    adminMemories: {
      title: 'Memory timeline',
      kicker: 'Her first year, in order',
      add: '+ Add a memory',
      edit: 'Edit',
      remove: 'Remove',
      confirmRemove: 'Remove this memory and its photo?',
      empty: 'No memories yet. The timeline is empty until you add one.',
      ageLabel: 'Age label (English)',
      ageLabelSw: 'Age label (Kiswahili)',
      happenedOn: 'Date',
      titleEn: 'Title (English)',
      titleSw: 'Title (Kiswahili)',
      captionEn: 'Caption (English)',
      captionSw: 'Caption (Kiswahili)',
      photo: 'Photo',
      photoHelp: 'Resized, turned the right way up and stripped of camera metadata.',
      replacePhoto: 'Choosing a new photo replaces the current one.',
      published: 'Published',
      publishedHelp: 'Unpublished memories are only visible here.',
      save: 'Save',
      cancel: 'Cancel',
      saving: 'Saving\u2026',
      noPhoto: 'No photo',
      draft: 'Draft',
    },
    adminGallery: {
      title: 'Gallery',
      kicker: 'Everything guests have sent, and your own',
      all: 'All \u00b7 {n}',
      waiting: 'Waiting \u00b7 {n}',
      approved: 'Approved \u00b7 {n}',
      rejected: 'Rejected \u00b7 {n}',
      albumAll: 'Every album',
      albumFirstYear: 'First year',
      albumPartyDay: 'Party day',
      addPhotos: '+ Add photos',
      addedBy: '{name} \u00b7 {album}',
      uploadName: 'Add them as',
      uploadNameHelp: 'Shown under the photo in the gallery.',
      uploadAlbum: 'Album',
      uploading: 'Uploading\u2026',
      approve: 'Approve',
      reject: 'Reject',
      remove: 'Delete',
      confirmRemove: 'Delete this photo for good?',
      empty: 'Nothing here yet.',
      openFull: 'Open full size',
      huntNote: 'Photo-hunt entries are reviewed on the host screen, not here.',
      stateWaiting: 'Waiting',
      stateApproved: 'Approved',
      stateRejected: 'Rejected',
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
        'Shown under the title on the homepage. Written by hand, so change it yourself whenever you move the start time — nothing rewrites it. Swahili counts the hours from dawn, where 1:00 pm is "saa saba mchana", which no date formatter will produce.',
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
    title: 'Sikukuu ya Kwanza ya {name}',
    when: 'Jumamosi 12 Desemba · Saa 7:00 mchana – 10:00 jioni · Arusha',
    turn: 'Fungua ukurasa',
    heroNote:
      'Mwaka mzima wa soksi ndogo, vidole vya kunata na kicheko kikubwa zaidi nyumbani. ' +
      'Njoo tule keki pamoja.',
    heroPhotosLabel: 'Picha za mwaka wa kwanza wa Amelia',
    countdownUnits: ['siku', 'saa', 'dakika', 'sekunde'],
    details: {
      kicker: 'Kabla ya kuja',
      title: 'Siku ya sherehe',
      note: 'Kila kitu unachohitaji kutufikia.',
      whenLabel: 'Lini',
      whereLabel: 'Wapi',
      dressLabel: 'Mavazi',
      bringLabel: 'Ulete nini',
      dress: 'Rangi nyekundu ya stroberi, pinki laini, au chochote mtoto wako atakalotulia nacho.',
      bring:
        'Njoo wewe mwenyewe. Ukipenda kuacha kitu, ujumbe kwenye kitabu cha wageni ni ' +
        'zawadi tutakayoitunza.',
      openMap: 'Fungua ramani',
      placeFallback: 'Arusha',
      scheduleLink: 'Tazama siku saa kwa saa',
    },
    activities: {
      kicker: 'Kwenye sherehe',
      title: 'Mambo ya kufanya',
      description:
        'Kuna mchezo kwa kila rika kwenye sherehe hii, na kona tulivu ya tovuti kwa ' +
        'yeyote anayependa kukaa chini na kipande cha keki.',
      keepsakeHeading: 'Kwa kitabu cha kumbukumbu',
    },
    thanks: {
      kicker: 'Ukurasa wa mwisho',
      title: 'Asante kwa kuja',
      body:
        'Amelia hataikumbuka siku hii — lakini sisi tutaikumbuka, na siku moja ataona ' +
        'picha hizi na kujua watu wangapi walifika kwa ajili yake. Asante kwa kutupa ' +
        'Jumapili yako, kwa kutufikia na kwa kuijaza bustani kelele. Ni jambo kubwa ' +
        'kwetu kwamba ulikubali kuja.',
      signoff: 'Kwa upendo wote, familia ya Amelia',
    },
    chapters: [
      {
        kicker: 'Sura ya kwanza',
        title: 'Siku yenyewe',
        description: 'Kinachoendelea kwenye sherehe, saa kwa saa.',
        links: [{ label: 'Ratiba', path: '/schedule' }],
      },
      {
        kicker: 'Sura ya pili',
        title: 'Mwaka wake wa kwanza',
        description: 'Mwaka wa matukio madogo, kwa picha.',
        links: [
          { label: 'Kumbukumbu', path: '/memories' },
          { label: 'Picha', path: '/gallery' },
        ],
      },
      {
        kicker: 'Sura ya tatu',
        title: 'Maneno kwa Amelia',
        description: 'Acha ujumbe, salamu ya heri au utabiri kuhusu maisha yake ya baadaye.',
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
    hunt: {
      title: 'Msako wa picha',
      chapter: 'Msako wa picha za stroberi',
      intro: 'Vitu vitano vya kupiga picha. Mwenyeji atapitia kila moja.',
      playingAs: 'Unacheza kama {name}',
      playingFor: 'Unachezea {team}',
      onMyOwn: 'Peke yangu',
      chooseTeam: 'Unachezea nani?',
      notYou: 'Si wewe?',
      yourName: 'Jina lako',
      start: 'Anza msako',
      points: 'pointi {n}',
      progress: '{approved} zimekubaliwa · {waiting} zinasubiri mwenyeji · {togo} zimebaki',
      statusTodo: 'Piga picha',
      statusWaiting: 'Inasubiri',
      statusApproved: 'Imekubaliwa',
      statusRejected: 'Jaribu tena',
      takePhoto: 'Piga picha',
      retake: 'Jaribu tena',
      sending: 'Inatuma…',
      sent: 'Imetumwa kwa mwenyeji',
      waitingNote: 'Mwenyeji ataipitia na kuiweka kwenye skrini kubwa.',
      rejectedNote: 'Bado kidogo — jaribu hii tena.',
      noMissions: 'Msako haujapangwa bado.',
      loading: 'Inapakia msako…',
      trouble: 'Msako haupatikani. Jaribu tena baada ya muda mfupi.',
      tooBig: 'Picha hiyo ni kubwa mno. Jaribu nyingine ndogo.',
      notAnImage: 'Faili hiyo si picha.',
      imageTooLarge: 'Picha hiyo ina pikseli nyingi mno.',
      nameMissing: 'Andika jina lako ili mwenyeji ajue picha ni ya nani.',

      reviewTitle: 'Msako wa picha',
      waitingPill: 'Zinasubiri · {n}',
      approvedPill: 'Zimekubaliwa · {n}',
      rejectedPill: 'Zimekataliwa · {n}',
      approve: 'Kubali',
      reject: 'Kataa',
      remove: 'Ondoa',
      confirmRemove: 'Ondoa picha hii kabisa?',
      queueClear: 'Hakuna inayosubiri. Picha zilizokubaliwa zipo kwenye TV.',
      submittedBy: '{name} · {time}',
      announceWinner: 'Tangaza mshindi',
      stopAnnouncing: 'Acha kutangaza',
      nobodyYet: 'Hakuna picha iliyokubaliwa bado.',

      tvTitle: 'Msako wa Picha za Stroberi',
      leaderboard: 'Jedwali la washindi',
      joinLine: 'Skani msimbo wa QR ulio kwenye meza ya keki ujiunge',
      noPhotosYet: 'Picha ya kwanza iliyokubaliwa itakuja hapa',
      winnerIs: '{name} ameshinda msako wa picha!',
    },
    headsUp: {
      categories: {
        baby_things: 'Vitu vya mtoto',
        animals: 'Wanyama',
        food: 'Chakula',
        cartoons: 'Katuni',
        tanzania: 'Tanzania',
        family: 'Familia',
        everyday: 'Maisha ya kila siku',
        funny: 'Mambo ya kuchekesha',
        music: 'Muziki',
        birthday: 'Sherehe ya kuzaliwa',
      },
      difficulties: { easy: 'Rahisi', medium: 'Wastani', hard: 'Ngumu' },
      kicker: 'Simu kwenye paji la uso',
      title: 'Berry Heads Up',
      category: 'Aina',
      level: 'Kiwango',
      round: 'Raundi',
      seconds: 'sekunde {n}',
      tiltDown: 'Inamisha chini',
      tiltDownWhat: 'umepata, +1',
      tiltUp: 'Inamisha juu',
      tiltUpWhat: 'ruka, −1',
      allowAndStart: 'Ruhusu mwendo na uanze',
      startWithButtons: 'Anza na vitufe',
      noSensor: 'Hakuna kitambua mwendo? Utapata vitufe kwenye skrini.',
      motionRefused: 'Simu hii haitumii mwendo — tumia vitufe.',
      getReady: 'Weka kwenye paji la uso!',
      turnSideways: 'Geuza simu ulalo',
      pass: 'Ruka',
      gotIt: 'Nimepata',
      stop: 'Maliza raundi',
      timesUp: 'Muda umeisha!',
      roundOver: 'Raundi imeisha',
      correctOne: 'sahihi 1',
      correctMany: 'sahihi {n}',
      passOne: 'iliyorukwa 1',
      passMany: 'zilizorukwa {n}',
      gotItList: 'Nimepata',
      passedList: 'Zilizorukwa',
      nextPlayer: 'Mchezaji mwingine',
      leaderboard: 'Jedwali la washindi',
      backToSetup: 'Rudi',
      yourName: 'Jina lako',
      save: 'Hifadhi raundi yangu',
      savedAs: 'Imehifadhiwa kama {name}',
      notYou: 'Si wewe?',
      noWords: 'Hakuna maneno ya kuchezea bado.',
      emptyCategory: 'Hakuna kitu hapa bado',
      loading: 'Inaleta maneno…',
      trouble: 'Mchezo haupatikani. Jaribu tena baada ya muda mfupi.',
      noRounds: 'Hakuna aliyecheza bado.',
    },
    keepsakes: {
      memoriesChapter: 'Sura ya pili',
      memoriesTitle: 'Mwaka wake wa kwanza',
      memoriesEmpty: 'Ratiba ya kumbukumbu bado inaandikwa.',

      galleryChapter: 'Sura ya pili',
      galleryTitle: 'Picha',
      galleryGateTitle: 'Picha hizi ni za wageni wa Amelia',
      galleryGateBody: 'Andika jina lako kama lilivyo kwenye orodha ya wageni ili ufungue.',
      yourName: 'Jina lako',
      namePlaceholder: 'mf. Neema Mushi',
      openGallery: 'Fungua picha',
      nameNotFound:
        'Hatukulipata jina hilo. Jaribu jina lako kamili, au waombe wazazi wa Amelia wakuongeze.',
      greeting: 'Habari, {name}',
      albumAll: 'Zote',
      albumFirstYear: 'Mwaka wa kwanza',
      albumPartyDay: 'Siku ya sherehe',
      albumPhotoHunt: 'Msako wa picha',
      addPhotos: '+ Ongeza picha zako',
      sending: 'Inatuma…',
      waitingOne: 'Picha yako 1 inasubiri idhini',
      waitingMany: 'Picha zako {n} zinasubiri idhini',
      galleryEmpty: 'Hakuna picha bado. Ongeza ya kwanza.',
      notYou: 'Si wewe?',
      tooBig: 'Picha hiyo ni kubwa mno. Jaribu nyingine ndogo.',
      notAnImage: 'Faili hiyo si picha.',
      imageTooLarge: 'Picha hiyo ina pikseli nyingi mno.',

      guestbookChapter: 'Sura ya tatu',
      guestbookTitle: 'Kitabu cha wageni',
      signName: 'Jina lako',
      signMessage: 'Andika ujumbe Amelia atakaosoma siku moja…',
      sign: 'Saini kitabu',
      signed: 'Imesainiwa. Asante!',
      guestbookEmpty: 'Kuwa wa kwanza kusaini.',

      predictionsChapter: 'Sura ya tatu',
      predictionsTitle: 'Utabiri',
      predictionsIntro: 'Bashiri Amelia atakuwa nani akikua.',
      seal: 'Funga utabiri wangu',
      sealed: 'Umefungwa. Asante!',
      openedAt18: 'Tutaufungua siku yake ya kuzaliwa ya 18',
      predictionsEmpty: 'Hakuna maswali bado.',
      nothingAnswered: 'Jibu angalau swali moja kwanza.',

      wishesChapter: 'Sura ya tatu',
      wishesTitle: 'Salamu za heri',
      wishPlaceholder: 'Mstari mmoja kwa Amelia…',
      sendWish: 'Tuma salamu yangu',
      wishSent: 'Salamu imetumwa!',
      wishSentBody: 'Itaonekana ukutani baada ya kupitishwa.',
      theWall: 'Ukuta wa salamu',
      wishesEmpty: 'Ukuta unasubiri salamu ya kwanza.',

      waitingForApproval: 'Inasubiri idhini',
      loading: 'Inapakia…',
      trouble: 'Haikupatikana. Jaribu tena baada ya muda mfupi.',
      nameMissing: 'Andika jina lako.',
      messageMissing: 'Andika kitu kwanza.',
    },
    approvals: {
      kicker: 'Hakuna kinachoonekana hadi ukubali',
      title: 'Idhini',
      all: 'Zote · {n}',
      guestbook: 'Kitabu cha wageni',
      wishes: 'Salamu',
      predictions: 'Utabiri',
      photos: 'Picha',
      approve: 'Kubali',
      reject: 'Kataa',
      queueClear: 'Hakuna inayosubiri. Kila kitu kimeamuliwa.',
      showRejected: 'Onyesha zilizokataliwa',
      showWaiting: 'Onyesha zinazosubiri',
      kinds: {
        guestbook: 'Kitabu',
        wish: 'Salamu',
        prediction: 'Utabiri',
        photo: 'Picha',
      },
    },
    gamesConfig: {
      title: 'Michezo',
      tabs: {
        songs: 'Nyimbo',
        charades: 'Vidokezo vya charades',
        headsUp: 'Maneno ya Heads Up',
        missions: 'Kazi za msako',
        levels: 'Viwango vya Berry Match',
        teams: 'Timu',
      },
      manageIn: 'Orodha hii inahaririwa kwenye Django admin kwa sasa.',
      openAdmin: 'Fungua kwenye Django admin',
      count: 'safu {n}',
      colText: 'Kiingereza',
      colTextSw: 'Kiswahili',
      colCategory: 'Aina',
      colDifficulty: 'Kiwango',
      colPoints: 'Pointi',
      colActive: 'Imewashwa',
      colName: 'Jina',
      colOrder: 'Mpangilio',
      colGoal: 'Lengo',
      colMoves: 'Hatua',
      colKinds: 'Aina za matunda',
      colLevel: 'Kiwango',
      colYoutube: 'Kitambulisho cha YouTube',
      colStart: 'Anza',
      colClip: 'Urefu',
      add: '+ Ongeza',
      save: 'Hifadhi',
      cancel: 'Ghairi',
      remove: 'Ondoa',
      confirmRemove: 'Ondoa safu hii?',
      empty: 'Hakuna kitu hapa bado.',
    },
    adminMemories: {
      title: 'Kumbukumbu',
      kicker: 'Mwaka wake wa kwanza, kwa mpangilio',
      add: '+ Ongeza kumbukumbu',
      edit: 'Hariri',
      remove: 'Ondoa',
      confirmRemove: 'Ondoa kumbukumbu hii na picha yake?',
      empty: 'Hakuna kumbukumbu bado. Ratiba haina kitu hadi uongeze.',
      ageLabel: 'Umri (Kiingereza)',
      ageLabelSw: 'Umri (Kiswahili)',
      happenedOn: 'Tarehe',
      titleEn: 'Kichwa (Kiingereza)',
      titleSw: 'Kichwa (Kiswahili)',
      captionEn: 'Maelezo (Kiingereza)',
      captionSw: 'Maelezo (Kiswahili)',
      photo: 'Picha',
      photoHelp: 'Inapunguzwa, inageuzwa vizuri na data ya kamera inaondolewa.',
      replacePhoto: 'Ukichagua picha mpya itachukua nafasi ya ya sasa.',
      published: 'Imechapishwa',
      publishedHelp: 'Zisizochapishwa zinaonekana hapa tu.',
      save: 'Hifadhi',
      cancel: 'Ghairi',
      saving: 'Inahifadhi\u2026',
      noPhoto: 'Hakuna picha',
      draft: 'Rasimu',
    },
    adminGallery: {
      title: 'Picha',
      kicker: 'Zote walizotuma wageni, na zako',
      all: 'Zote \u00b7 {n}',
      waiting: 'Zinasubiri \u00b7 {n}',
      approved: 'Zimekubaliwa \u00b7 {n}',
      rejected: 'Zimekataliwa \u00b7 {n}',
      albumAll: 'Albamu zote',
      albumFirstYear: 'Mwaka wa kwanza',
      albumPartyDay: 'Siku ya sherehe',
      addPhotos: '+ Ongeza picha',
      addedBy: '{name} \u00b7 {album}',
      uploadName: 'Ziongeze kama',
      uploadNameHelp: 'Jina linaloonekana chini ya picha.',
      uploadAlbum: 'Albamu',
      uploading: 'Inapakia\u2026',
      approve: 'Kubali',
      reject: 'Kataa',
      remove: 'Ondoa',
      confirmRemove: 'Ondoa picha hii kabisa?',
      empty: 'Hakuna kitu hapa bado.',
      openFull: 'Fungua ukubwa kamili',
      huntNote: 'Picha za msako hupitiwa kwenye skrini ya mwenyeji, si hapa.',
      stateWaiting: 'Inasubiri',
      stateApproved: 'Imekubaliwa',
      stateRejected: 'Imekataliwa',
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
        'Unaonekana chini ya kichwa kwenye ukurasa wa kwanza. Umeandikwa kwa mkono, kwa hiyo ubadilishe mwenyewe kila unapobadilisha saa ya kuanza — hakuna kinachoubadilisha kiotomatiki. Kiswahili huhesabu saa kuanzia asubuhi, ambapo 1:00 pm ni "saa saba mchana".',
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

/**
 * One drawing per keepsake chapter, read by position, the way the arcade's
 * blurbs are. Not copy — which is why it is a const here and no longer an
 * `art` string sitting in both languages saying the same thing.
 */
export const CHAPTER_ICONS: IconName[] = ['tent', 'photos', 'letter'];

/**
 * The twelve tiles of the homepage mosaic, in the order they are laid out.
 *
 * Not copy, which is why it is a const and not a string table: the grid is
 * decoration behind the title card and is hidden from assistive technology
 * (`heroPhotosLabel` is what a screen reader hears instead). Each name is the
 * file under `public/photos/`, matched by a rule in `features/home/home.scss`.
 *
 * Twelve rather than nine or ten: it divides by 3, 4 and 6, which is exactly
 * the column count the grid uses on a phone, a tablet and a laptop, so no
 * screen is ever left with a hole in the mosaic. The order runs roughly
 * oldest to newest, and puts the birthday-ish tiles on the bottom row, which
 * is the row a phone still shows under the card.
 */
export const HERO_PHOTOS = [
  'newborn',
  'first-sips',
  'first-smile',
  'at-the-beach',
  'with-mum',
  'sunday-best',
  'with-dad',
  'little-crown',
  'giggles',
  'candles',
  'family',
  'bunny-ears',
];
