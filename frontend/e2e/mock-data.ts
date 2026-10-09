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
