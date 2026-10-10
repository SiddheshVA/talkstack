/** API responses in the backend's shapes (docs/API.md), for screens that need data or would call the AI. */

export const ME_B1 = {
  id: 99,
  name: 'Priya Sharma',
  email: 'priya@example.com',
  currentLevel: 'B1',
  targetRole: null,
  currentStreak: 6,
}

export const SUMMARY_B1 = {
  name: 'Priya Sharma',
  currentLevel: 'B1',
  levelTestRequired: false,
  latestAssessment: {
    level: 'B1',
    type: 'WEEKLY',
    fluencyScore: 54,
    grammarScore: 48,
    vocabularyScore: 52,
    pronunciationScore: null,
    assessedAt: '2026-10-05T09:00:00',
  },
  levelProgress: {
    currentLevel: 'B1',
    nextLevel: 'B2',
    averageScore: 53,
    basedOnScores: 6,
    bandStart: 41,
    nextLevelStartsAt: 61,
    progressPercent: 60,
    pointsToNextLevel: 8,
  },
  levelRecheckDue: false,
  streak: { displayStreak: 6, currentStreak: 6, longestStreak: 11, lastActiveDate: '2026-10-09' },
  today: {
    date: '2026-10-09',
    dailyWordsLearned: 3,
    dailyWordsAssigned: 5,
    dailyWordsGoal: 5,
    practiceMinutes: 18,
  },
  totals: {
    sessionsByMode: { CONVERSATION: 9, INTERVIEW: 4, LEVEL_TEST: 2 },
    sessions: 15,
    practiceMinutes: 212,
    minutesSpoken: 0,
    wordsLearned: 34,
    interviewsCompleted: 3,
  },
  thisWeek: { weekStart: '2026-10-06', sessions: 5, practiceMinutes: 74 },
}

export const LEVEL_TEST_START = {
  sessionId: 501,
  questions: [
    { questionIndex: 1, text: 'Introduce yourself.' },
    { questionIndex: 2, text: 'Describe your typical day.' },
    { questionIndex: 3, text: 'Tell me about a project you worked on and your role in it.' },
    { questionIndex: 4, text: 'What is the hardest technical problem you solved, and how?' },
    { questionIndex: 5, text: 'Do you think AI will replace software engineers? Explain your opinion.' },
  ],
}

export const LEVEL_TEST_RESULT = {
  assessmentId: 77,
  level: 'B1',
  type: 'INITIAL',
  scores: { fluency: 58, grammar: 49, vocabulary: 55, pronunciation: null },
  strengths: ['Clear structure in longer answers', 'Good technical vocabulary'],
  weaknesses: ['Past tense forms', 'Articles (a / the)'],
  summary:
    'You explain your work clearly and keep your answers organised. Focus on past tenses and articles to sound more natural.',
  mistakes: [
    {
      type: 'GRAMMAR',
      originalText: 'I am working here since two years',
      correctedText: 'I have been working here for two years',
      explanation: 'Use the present perfect continuous with “for” for a duration.',
    },
    {
      type: 'GRAMMAR',
      originalText: 'Last month I have fixed a memory leak',
      correctedText: 'Last month I fixed a memory leak',
      explanation: 'Use the past simple with a finished time like “last month”.',
    },
    {
      type: 'WORD_CHOICE',
      originalText: 'I did a mistake in the query',
      correctedText: 'I made a mistake in the query',
      explanation: 'We “make” mistakes, not “do” them.',
    },
  ],
}

/** Five answers that pass the 20-character minimum. */
export const LEVEL_TEST_ANSWERS = [
  'Hi, I am Arjun, a backend developer with two years of experience in Java and Spring Boot.',
  'I start my day with a stand-up, then I write code and review pull requests from my team.',
  'I built a payment service for our shop. I was responsible for the API and the database design.',
  'Our search was very slow, so I added an index and a cache, and the response time went down a lot.',
  'I do not think so. AI helps us write code faster, but engineers still need to design and decide.',
]

export const DAILY_WORDS_TODAY = {
  date: '2026-10-09',
  words: [
    {
      id: 1,
      word: 'walk you through',
      meaning: 'to explain something step by step',
      exampleSentence: 'Let me walk you through the architecture.',
      level: 'B1',
      category: 'INTERVIEW',
      assignedDate: '2026-10-09',
      status: 'LEARNED',
      userSentence: 'Let me walk you through our release process.',
      learnedAt: '2026-10-09T09:10:00',
    },
    {
      id: 2,
      word: 'trade-off',
      meaning: 'a balance between two things you cannot have at the same time',
      exampleSentence: 'Caching is a trade-off between speed and fresh data.',
      level: 'B1',
      category: 'TECH',
      assignedDate: '2026-10-09',
      status: 'LEARNED',
      userSentence: 'Every design is a trade-off.',
      learnedAt: '2026-10-09T09:12:00',
    },
    {
      id: 3,
      word: 'bottleneck',
      meaning: 'the slowest part of a process that holds everything else back',
      exampleSentence: 'The database was the bottleneck.',
      level: 'B1',
      category: 'TECH',
      assignedDate: '2026-10-09',
      status: 'LEARNED',
      userSentence: 'The bottleneck was our CI pipeline.',
      learnedAt: '2026-10-09T09:15:00',
    },
    {
      id: 4,
      word: 'catch up',
      meaning: 'to talk to someone to share recent news',
      exampleSentence: 'Let’s catch up after the sprint review.',
      level: 'B2',
      category: 'EVERYDAY',
      assignedDate: '2026-10-09',
      status: 'PENDING',
      userSentence: null,
      learnedAt: null,
    },
    {
      id: 5,
      word: 'take ownership',
      meaning: 'to accept full responsibility for a task or result',
      exampleSentence: 'She took ownership of the migration.',
      level: 'B2',
      category: 'INTERVIEW',
      assignedDate: '2026-10-09',
      status: 'PENDING',
      userSentence: null,
      learnedAt: null,
    },
  ],
}

export const DASHBOARD_MISTAKES = {
  range: '30d',
  from: '2026-09-10',
  to: '2026-10-09',
  byType: [
    { type: 'GRAMMAR', count: 9 },
    { type: 'WORD_CHOICE', count: 4 },
    { type: 'PRONUNCIATION', count: 0 },
    { type: 'FILLER', count: 3 },
  ],
  topRepeated: [
    {
      text: 'i have fixed it yesterday',
      correctedText: 'I fixed it yesterday',
      type: 'GRAMMAR',
      count: 4,
      lastSeen: '2026-10-08T18:20:00',
    },
    {
      text: 'do a mistake',
      correctedText: 'make a mistake',
      type: 'WORD_CHOICE',
      count: 3,
      lastSeen: '2026-10-07T11:05:00',
    },
    {
      text: 'we does code review',
      correctedText: 'we do code reviews',
      type: 'GRAMMAR',
      count: 2,
      lastSeen: '2026-10-06T10:00:00',
    },
  ],
  weeklyTrend: [],
}

export const DASHBOARD_WEAK_AREAS = {
  weaknesses: [
    { text: 'Past tense forms', count: 3, lastSeen: '2026-10-08T18:20:00' },
    { text: 'Articles (a / the)', count: 2, lastSeen: '2026-10-07T11:05:00' },
    { text: 'Concrete examples in answers', count: 2, lastSeen: '2026-10-06T10:00:00' },
    { text: 'Filler words', count: 1, lastSeen: '2026-10-05T10:00:00' },
  ],
  topMistakeTypes: [
    { type: 'GRAMMAR', count: 9 },
    { type: 'WORD_CHOICE', count: 4 },
    { type: 'FILLER', count: 3 },
  ],
  mistakeTypesFrom: '2026-09-10',
}

/** A user who just finished the first level test: no practice, no repeated mistakes yet. */
export const SUMMARY_NEW_B1 = {
  ...SUMMARY_B1,
  levelProgress: {
    ...SUMMARY_B1.levelProgress,
    averageScore: 54,
    basedOnScores: 1,
    progressPercent: 65,
    pointsToNextLevel: 7,
  },
  streak: { displayStreak: 1, currentStreak: 1, longestStreak: 1, lastActiveDate: '2026-10-09' },
  today: {
    date: '2026-10-09',
    dailyWordsLearned: 0,
    dailyWordsAssigned: 5,
    dailyWordsGoal: 5,
    practiceMinutes: 0,
  },
  totals: {
    sessionsByMode: { CONVERSATION: 0, INTERVIEW: 0, LEVEL_TEST: 1 },
    sessions: 1,
    practiceMinutes: 5,
    minutesSpoken: 0,
    wordsLearned: 0,
    interviewsCompleted: 0,
  },
  thisWeek: { weekStart: '2026-10-06', sessions: 1, practiceMinutes: 5 },
}

/** Older words for the history list (today's five come first). */
export const DAILY_WORDS_HISTORY = [
  ...DAILY_WORDS_TODAY.words,
  {
    id: 11,
    word: 'on the same page',
    meaning: 'to agree or understand something in the same way',
    exampleSentence: null,
    level: 'B2',
    category: 'EVERYDAY',
    assignedDate: '2026-10-08',
    status: 'LEARNED',
    userSentence: 'Before coding, let’s make sure we’re on the same page about the API.',
    learnedAt: '2026-10-08T09:20:00',
  },
  {
    id: 12,
    word: 'edge case',
    meaning: 'an unusual situation that happens only at the limits',
    exampleSentence: null,
    level: 'B1',
    category: 'TECH',
    assignedDate: '2026-10-08',
    status: 'LEARNED',
    userSentence: 'We missed an edge case when the cart was empty.',
    learnedAt: '2026-10-08T09:25:00',
  },
  {
    id: 13,
    word: 'stakeholder',
    meaning: 'a person with an interest in a project',
    exampleSentence: null,
    level: 'B2',
    category: 'INTERVIEW',
    assignedDate: '2026-10-08',
    status: 'PENDING',
    userSentence: null,
    learnedAt: null,
  },
  {
    id: 14,
    word: 'roll back',
    meaning: 'to return to an earlier version',
    exampleSentence: null,
    level: 'B1',
    category: 'TECH',
    assignedDate: '2026-10-07',
    status: 'LEARNED',
    userSentence: 'We had to roll back the release after the login bug.',
    learnedAt: '2026-10-07T18:00:00',
  },
]

/** GET /api/conversations/topics for B1 (mirrors the backend's ConversationTopics). */
export const CONVERSATION_TOPICS_B1 = {
  level: 'B1',
  topics: [
    'A bug that was hard to find',
    'Code reviews: what makes them useful',
    'Working from home vs. the office',
    'A project you are proud of',
    'How you keep learning new technologies',
    'Travel and holidays',
    'Meetings: which ones are useful and which are not',
    'Explaining a technical idea to a non-technical person',
    'Your dream job in five years',
  ],
}
