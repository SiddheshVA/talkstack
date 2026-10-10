# TalkStack API

Reference for building the frontend. Every example below is a real request/response shape captured from the
backend (AI text and timestamps are illustrative).

- Base URL (local): `http://localhost:8080`
- All routes start with `/api/`. JSON in, JSON out (`Content-Type: application/json`).
- CORS allows `http://localhost:5173` (Vite dev server).
- Interactive docs: run with the `dev` profile (`SPRING_PROFILES_ACTIVE=dev`) and open
  `http://localhost:8080/swagger-ui.html`; click **Authorize** and paste a token from `/api/auth/login`.

## Contents

1. [Conventions](#conventions)
2. [Errors](#errors)
3. [Typical user flow](#typical-user-flow)
4. [Auth and profile](#auth-and-profile)
5. [Level test](#level-test)
6. [Daily words](#daily-words)
7. [Conversation practice](#conversation-practice)
8. [Interview practice](#interview-practice)
9. [Dashboard](#dashboard)
10. [Background behaviour](#background-behaviour)
11. [Enums and limits](#enums-and-limits)

---

## Conventions

| Topic | Rule |
|---|---|
| Authentication | `Authorization: Bearer <token>` on every route except `/api/auth/**`. Tokens last 24 hours. |
| Ownership | A user only ever sees their own data. Another user's session id returns **404**, not 403. |
| Dates | `LocalDate` as `"2026-10-08"`, `LocalDateTime` as `"2026-10-08T12:05:00"` (no zone). All dates and times are **Asia/Kolkata**; "today" and weeks (Monday start) use that zone. |
| Scores | English scores (fluency, grammar, vocabulary) and session/interview content scores are **0-100**. A single interview answer's `contentScore` is **0-10**. `pronunciation` is always `null` until voice input exists. |
| CEFR levels | `A1` < `A2` < `B1` < `B2` < `C1` < `C2`. Bands used by the graders: A1 0-20, A2 21-40, B1 41-60, B2 61-75, C1 76-90, C2 91-100. |
| Pagination | `?page=0&size=20` (size 1-50). Response: `{ "content": [...], "page", "size", "totalElements", "totalPages" }`. Lists are newest first. |
| Nulls | Missing values are `null`; empty lists are `[]` (never missing). Some responses omit hidden fields entirely (MOCK interviews, see below). |
| AI calls | Endpoints marked **AI** make one model call and usually take 1-3 s. Show a loading state. They can fail with 502/503 (retry). |
| Voice input | Send `speakingSeconds` (1-600) with an answer when it came from speech; it enables words-per-minute and fillers-per-minute stats. |

## Errors

Every error has the same shape:

```json
{ "status": 409, "error": "Conflict", "message": "Take the level test first", "timestamp": "2026-10-08T06:42:35.007Z" }
```

Validation errors add `fieldErrors` (field -> message):

```json
{
  "status": 400, "error": "Bad Request", "message": "Validation failed",
  "fieldErrors": { "password": "Password must be between 8 and 72 characters", "email": "Email must be valid", "name": "Name is required" },
  "timestamp": "2026-10-08T06:42:37.205Z"
}
```

| Status | When | Frontend action |
|---|---|---|
| 400 | Validation failed (`fieldErrors`), malformed JSON, bad parameter (e.g. `range=7d`), duplicate question index | Show the messages next to the fields |
| 401 | Missing/invalid/expired token (`"Authentication required"`), wrong login (`"Invalid email or password"`) | Send to login |
| 404 | Unknown id, or a session that belongs to someone else | "Not found" |
| 409 | State conflict: email taken, `"Take the level test first"`, session already ended/submitted, word already learned or not today's, message/answer limit reached, interview already complete | Show `message`; usually refresh the screen |
| 502 | The AI answered with something unusable (every model in the chain) | "Please try again" |
| 503 | Every AI model is unavailable or rate limited | "Please try again in a moment" |
| 500 | Unexpected error (generic message, details only in the server log) | Generic error |

## Typical user flow

```
1. POST /api/auth/register (or /login)             -> store the token
2. GET  /api/dashboard/summary                     -> levelTestRequired = true for a new user
3. POST /api/level-test/start                      -> 5 questions
   POST /api/level-test/{sessionId}/submit         -> CEFR level, scores, mistakes          (AI)
4. GET  /api/daily-words/today                     -> 5 words (generated on first call)      (AI once per day)
   POST /api/daily-words/{id}/practice             -> correct? -> LEARNED                   (AI)
5. Conversation:
   POST /api/conversations/start                   -> opening message                      (AI)
   POST /api/conversations/{id}/messages           -> reply + corrections (repeat)          (AI)
   POST /api/conversations/{id}/end                -> scores + streak                       (AI)
   or interview:
   POST /api/interviews/start                      -> greeting + first question             (AI)
   POST /api/interviews/{id}/answers               -> next question (+ evaluation)          (AI)
   POST /api/interviews/{id}/end                   -> scores, tips, all evaluations         (AI)
6. GET  /api/dashboard/*                           -> charts (no AI)
7. When summary.levelRecheckDue = true             -> prompt the weekly level test again
```

Sessions left open are ended automatically after 30 minutes without a message (see
[Background behaviour](#background-behaviour)).

---

## Auth and profile

### POST /api/auth/register

Public. Email is case-insensitive (stored lower-case). Password 8-72 characters, name 1-100.

```json
{ "name": "Priya Sharma", "email": "priya@example.com", "password": "Password123" }
```

`201 Created`

```json
{
  "token": "eyJhbGciOiJIUzM4NCJ9.eyJzdWIiOiJwcml5YUBleGFtcGxlLmNvbSIs...",
  "user": { "id": 1, "name": "Priya Sharma", "email": "priya@example.com", "currentLevel": null, "targetRole": null, "currentStreak": 0 }
}
```

Errors: 400 (validation), 409 (`"An account with email priya@example.com already exists"`).

### POST /api/auth/login

Public.

```json
{ "email": "priya@example.com", "password": "Password123" }
```

`200 OK`: same shape as register. Errors: 400, 401 `"Invalid email or password"` (same message for unknown email).

### GET /api/users/me

`200 OK`

```json
{ "id": 1, "name": "Priya Sharma", "email": "priya@example.com", "currentLevel": "B1", "targetRole": null, "currentStreak": 3 }
```

For the streak to show, prefer `GET /api/dashboard/summary` (it applies the display rule).

---

## Level test

Five fixed questions, easy to harder. One AI call grades all answers. The first test is `INITIAL`, later ones
`WEEKLY`. Submitting updates `currentLevel` and the streak.

### POST /api/level-test/start

No body. `201 Created`

```json
{
  "sessionId": 1,
  "questions": [
    { "questionIndex": 1, "text": "Introduce yourself." },
    { "questionIndex": 2, "text": "Describe your typical day." },
    { "questionIndex": 3, "text": "Tell me about a project you worked on and your role in it." },
    { "questionIndex": 4, "text": "What is the hardest technical problem you solved, and how?" },
    { "questionIndex": 5, "text": "Do you think AI will replace software engineers? Explain your opinion." }
  ]
}
```

### POST /api/level-test/{sessionId}/submit (AI)

All 5 answers, each `questionIndex` 1-5 exactly once, answers 20-2000 characters.

```json
{
  "answers": [
    { "questionIndex": 1, "answer": "Hi, I'm Priya, a backend developer with three years of experience..." },
    { "questionIndex": 2, "answer": "..." },
    { "questionIndex": 3, "answer": "..." },
    { "questionIndex": 4, "answer": "..." },
    { "questionIndex": 5, "answer": "..." }
  ]
}
```

`200 OK`

```json
{
  "assessmentId": 1,
  "level": "B1",
  "type": "INITIAL",
  "scores": { "fluency": 55, "grammar": 48, "vocabulary": 52, "pronunciation": null },
  "strengths": ["Clear structure", "Good technical vocabulary"],
  "weaknesses": ["Past tense forms", "Articles"],
  "summary": "You explain your work clearly. Focus on past tenses to sound more natural.",
  "mistakes": [
    {
      "type": "GRAMMAR",
      "originalText": "I am working here since two years",
      "correctedText": "I have been working here for two years",
      "explanation": "Use the present perfect continuous with 'for' for a duration."
    }
  ]
}
```

Errors: 400 (fewer than 5 answers, too short, duplicate index), 404 (not your session), 409 (`"This level test has
already been submitted"`, or closed after 24 h unused), 502/503 (AI; the test stays open, so the same request can be
retried).

### GET /api/level-test/history

`200 OK`: newest first, `[]` if none.

```json
[
  {
    "id": 1, "level": "B1", "type": "INITIAL",
    "fluencyScore": 55, "grammarScore": 48, "vocabularyScore": 52, "pronunciationScore": null,
    "strengths": ["Clear structure", "Good technical vocabulary"],
    "weaknesses": ["Past tense forms", "Articles"],
    "summary": "You explain your work clearly. Focus on past tenses to sound more natural.",
    "assessedAt": "2026-10-08T12:04:35"
  }
]
```

---

## Daily words

Five words or phrases per day: 3 at the user's level, 2 one level above (all C2 for C2 users), covering
EVERYDAY, TECH and INTERVIEW. A user never gets the same word twice. Requires a level.

### GET /api/daily-words/today (AI on the first call of the day)

`200 OK`

```json
{
  "date": "2026-10-08",
  "words": [
    {
      "id": 1, "word": "walk you through", "meaning": "to explain something step by step",
      "exampleSentence": "Let me walk you through the architecture of our payment service.",
      "level": "B1", "category": "INTERVIEW", "assignedDate": "2026-10-08",
      "status": "PENDING", "userSentence": null, "learnedAt": null
    },
    {
      "id": 2, "word": "trade-off", "meaning": "a balance between two things you cannot have at the same time",
      "exampleSentence": "Caching is a trade-off between speed and fresh data.",
      "level": "B1", "category": "TECH", "assignedDate": "2026-10-08",
      "status": "PENDING", "userSentence": null, "learnedAt": null
    }
  ]
}
```

(5 words in practice; 2 shown.) Errors: 409 `"Take the level test first"`, 502/503.

### POST /api/daily-words/{id}/practice (AI)

The user writes one sentence with the word: at least 5 words, at most 300 characters. Any standard meaning or form
of the word counts (e.g. "caught up" for "catch up").

```json
{ "sentence": "Let me walk you through how our login flow works." }
```

`200 OK`, correct: the word becomes `LEARNED` (counts for the streak).

```json
{ "correct": true, "feedback": "Great job! You used \"walk you through\" naturally.", "correctedSentence": null, "status": "LEARNED" }
```

`200 OK`, not correct: stays `PENDING` (the user can try again); the issues are saved to their mistake book.

```json
{
  "correct": false,
  "feedback": "\"Trade-off\" is a noun for a balance between two options.",
  "correctedSentence": "There is a trade-off between eating lunch early and finishing the task.",
  "status": "PENDING"
}
```

Errors: 400 (fewer than 5 words / too long), 404 (not your word), 409 (`"You have already learned this word"`,
`"You can only practise today's words"`), 502/503.

### GET /api/daily-words/history?status=&page=&size=

`status` optional: `PENDING` or `LEARNED`. Newest first.

```json
{
  "content": [
    {
      "id": 5, "word": "on the same page", "meaning": "to agree or understand something in the same way",
      "exampleSentence": "Before coding, let's make sure we are on the same page.",
      "level": "B2", "category": "EVERYDAY", "assignedDate": "2026-10-08",
      "status": "PENDING", "userSentence": null, "learnedAt": null
    }
  ],
  "page": 0, "size": 2, "totalElements": 4, "totalPages": 2
}
```

---

## Conversation practice

Free conversation with an AI partner who adapts to the user's level, corrects real mistakes (up to 5 per turn,
never overlapping) and encourages today's daily words. Requires a level. Max 30 user messages per session.

### GET /api/conversations/topics?level=

Suggested topics for a level (the list "no topic" picks from). `level` is optional: without it the user's own level
is used, and B1 before the first level test. A bad level is 400. No AI call.

```json
{ "level": "B1", "topics": ["A bug that was hard to find", "Code reviews: what makes them useful", "..."] }
```

### POST /api/conversations/start (AI)

Body optional. Without a topic, one is picked for the user's level.

```json
{ "topic": "Code reviews" }
```

`201 Created`

```json
{ "sessionId": 2, "topic": "Code reviews", "openingMessage": "Hi Priya! Let's talk about code reviews. How does your team do them?" }
```

Errors: 409 `"Take the level test first"`, 400 (topic over 100 characters), 502/503 (no session is created).

### POST /api/conversations/{id}/messages (AI)

`text` 1-1000 characters; `speakingSeconds` optional (voice input).

```json
{ "text": "Um, basically we does code review for every pull request, and it is a good trade-off.", "speakingSeconds": 7 }
```

`200 OK`

```json
{
  "reply": "That sounds useful! What do you look for first when you review code?",
  "corrections": [
    { "type": "GRAMMAR", "originalText": "we does", "correctedText": "we do", "explanation": "Use 'do' with 'we'." }
  ],
  "fillerWords": ["um", "basically"],
  "dailyWordsUsed": ["trade-off"],
  "userMessagesLeft": 29
}
```

`corrections[].originalText` is copied from the user's text, so the UI can highlight it. `fillerWords` lists each
filler found (`um`, `uh`, `basically`, `actually`, `literally`, and `like` / `you know` / `I mean` only when used as
fillers). `dailyWordsUsed` lists any of the user's daily words in the text.

Errors: 400, 404, 409 (`"This conversation has already ended"`, `"This conversation has reached 30 messages. End
it to see your scores."`), 502/503 (nothing is saved; resend).

### POST /api/conversations/{id}/end (AI if the user wrote anything)

No body. `200 OK`

```json
{
  "session": {
    "sessionId": 2, "topic": "Code reviews", "ended": true,
    "startedAt": "2026-10-08T12:00:00", "endedAt": "2026-10-08T12:08:00", "durationSeconds": 480,
    "userMessageCount": 1,
    "fluencyScore": 52, "grammarScore": 46, "vocabularyScore": 50,
    "summary": "You keep the conversation going well. Practise subject-verb agreement.",
    "strengths": ["Keeps the conversation going"], "weaknesses": ["Subject-verb agreement"],
    "fillerWordCount": 2, "wordsPerMinute": 137.1
  },
  "currentStreak": 1
}
```

A session with no user messages is closed without scores (scores `null`, streak unchanged). `wordsPerMinute` is
`null` unless `speakingSeconds` was sent. Errors: 404, 409 (already ended), 502/503 (the session stays open; retry).

### GET /api/conversations/{id}

Transcript, corrections and scores.

```json
{
  "session": { "sessionId": 2, "topic": "Code reviews", "ended": true, "...": "same as the end response" },
  "messages": [
    { "sender": "AI", "text": "Hi Priya! Let's talk about code reviews. How does your team do them?", "createdAt": "2026-10-08T12:00:00" },
    { "sender": "USER", "text": "Um, basically we does code review for every pull request, and it is a good trade-off.", "createdAt": "2026-10-08T12:01:10" },
    { "sender": "AI", "text": "That sounds useful! What do you look for first when you review code?", "createdAt": "2026-10-08T12:01:11" }
  ],
  "corrections": [
    { "type": "GRAMMAR", "originalText": "we does", "correctedText": "we do", "explanation": "Use 'do' with 'we'." }
  ]
}
```

### GET /api/conversations?page=&size=

```json
{
  "content": [
    { "sessionId": 2, "topic": "Code reviews", "ended": true, "startedAt": "2026-10-08T12:00:00", "durationSeconds": 480,
      "fluencyScore": 52, "grammarScore": 46, "vocabularyScore": 50 }
  ],
  "page": 0, "size": 20, "totalElements": 1, "totalPages": 1
}
```

---

## Interview practice

A mock interview for a software engineering role. The interviewer asks one question at a time and may ask up to 2
follow-ups when an answer is vague or wrong. Follow-ups do not count toward `questionCount`. Requires a level.

- **PRACTICE** mode: every answer returns its evaluation, corrections and filler words.
- **MOCK** mode: answers return only the next question and progress; evaluations are revealed by `/end` (and by
  `GET /{id}` once ended).

### POST /api/interviews/start (AI)

| Field | Values |
|---|---|
| `role` (required) | `Java Backend Developer`, `Frontend Developer`, `Full Stack Developer`, `SDE-1`, `Data Engineer`, `DevOps Engineer` (case-insensitive) |
| `roundType` (required) | `HR` (behavioural, STAR), `TECHNICAL` (concepts, no live coding), `PROJECT` (about the user's project) |
| `difficulty` (required) | `FRESHER`, `JUNIOR` (1-2 years), `MID` (3-5 years) |
| `mode` (required) | `PRACTICE`, `MOCK` |
| `questionCount` | 3-8 main questions, default 5 |
| `projectContext` | Up to 1000 characters describing the project (used in `PROJECT` rounds) |

```json
{ "role": "Java Backend Developer", "roundType": "TECHNICAL", "difficulty": "JUNIOR", "mode": "PRACTICE", "questionCount": 3 }
```

`201 Created`

```json
{
  "sessionId": 3, "role": "Java Backend Developer", "roundType": "TECHNICAL", "difficulty": "JUNIOR",
  "mode": "PRACTICE", "questionCount": 3,
  "greeting": "Welcome! This is the technical round for the Java Backend Developer role.",
  "firstQuestion": "Can you explain the difference between a HashMap and a ConcurrentHashMap?"
}
```

Errors: 400 (unknown role: message lists the valid roles; questionCount out of range; bad enum), 409 (no level),
502/503.

### POST /api/interviews/{id}/answers (AI)

`text` 1-2000 characters; `speakingSeconds` optional.

```json
{ "text": "HashMap are thread-safe and ConcurrentHashMap is older." }
```

`200 OK` (PRACTICE)

```json
{
  "nextQuestion": "What problems can happen if two threads write to a HashMap at the same time?",
  "isFollowUp": true,
  "interviewComplete": false,
  "mainQuestionsAnswered": 1,
  "questionCount": 3,
  "evaluation": {
    "contentScore": 3,
    "contentFeedback": "HashMap is not thread-safe; ConcurrentHashMap is designed for concurrent access without locking the whole map.",
    "communicationFeedback": "Clear and short, but give a concrete example.",
    "improvedAnswer": "A HashMap is not thread-safe, so concurrent writes can corrupt it. ConcurrentHashMap allows safe concurrent reads and writes by locking only small parts of the map..."
  },
  "corrections": [
    { "type": "GRAMMAR", "originalText": "HashMap are", "correctedText": "HashMap is", "explanation": "'HashMap' is singular." }
  ],
  "fillerWords": [],
  "dailyWordsUsed": []
}
```

`200 OK` (MOCK): evaluation fields are absent until the end.

```json
{ "nextQuestion": "What was the result, and what did you learn?", "isFollowUp": true, "interviewComplete": false, "mainQuestionsAnswered": 1, "questionCount": 5 }
```

When the last main question is answered, `interviewComplete` is `true` and `nextQuestion` is a closing remark;
call `/end` next. Errors: 404, 409 (`"All 3 questions have been answered. End the interview to see your results."`,
already ended, `"Another answer was saved at the same time. Please reload the interview."`), 502/503 (nothing is saved).

### POST /api/interviews/{id}/end (AI if there are answers)

`200 OK`: final scores (0-100), three tips, and every answer with its evaluation (this is where MOCK reveals them).

```json
{
  "session": {
    "sessionId": 3, "role": "Java Backend Developer", "roundType": "TECHNICAL", "difficulty": "JUNIOR", "mode": "PRACTICE",
    "questionCount": 3, "mainQuestionsAnswered": 1, "ended": true,
    "startedAt": "2026-10-08T12:10:00", "endedAt": "2026-10-08T12:18:00", "durationSeconds": 480,
    "contentScore": 35, "fluencyScore": 50, "grammarScore": 45, "vocabularyScore": 50,
    "summary": "You answer quickly. Review Java concurrency basics.",
    "strengths": ["Answers directly"], "weaknesses": ["Java concurrency"],
    "improvementTips": ["Review how ConcurrentHashMap works", "Give a concrete example in each answer", "Check subject-verb agreement"],
    "fillerWordCount": 0, "wordsPerMinute": null
  },
  "answers": [
    {
      "question": "Can you explain the difference between a HashMap and a ConcurrentHashMap?",
      "isFollowUp": false,
      "answer": "HashMap are thread-safe and ConcurrentHashMap is older.",
      "evaluation": { "contentScore": 3, "contentFeedback": "...", "communicationFeedback": "...", "improvedAnswer": "..." }
    }
  ],
  "corrections": [
    { "type": "GRAMMAR", "originalText": "HashMap are", "correctedText": "HashMap is", "explanation": "'HashMap' is singular." }
  ],
  "currentStreak": 1
}
```

### GET /api/interviews/{id}

`{ "session": {...}, "messages": [...], "answers": [...], "corrections": [...] }` (shapes as above). For a MOCK
interview that has not ended, `answers` and `corrections` are absent:

```json
{
  "session": { "sessionId": 4, "role": "Full Stack Developer", "roundType": "HR", "difficulty": "FRESHER", "mode": "MOCK",
               "questionCount": 5, "mainQuestionsAnswered": 1, "ended": false, "startedAt": "2026-10-08T12:20:00",
               "endedAt": null, "durationSeconds": null, "contentScore": null, "fluencyScore": null, "grammarScore": null,
               "vocabularyScore": null, "summary": null, "strengths": [], "weaknesses": [], "improvementTips": [],
               "fillerWordCount": null, "wordsPerMinute": null },
  "messages": [
    { "sender": "AI", "text": "Welcome to this HR round.", "createdAt": "2026-10-08T12:20:00" },
    { "sender": "AI", "text": "Tell me about a time you disagreed with a teammate.", "createdAt": "2026-10-08T12:20:00" },
    { "sender": "USER", "text": "In my project a teammate wanted a different database, so we compared both options.", "createdAt": "2026-10-08T12:21:30" },
    { "sender": "AI", "text": "What was the result, and what did you learn?", "createdAt": "2026-10-08T12:21:32" }
  ]
}
```

### GET /api/interviews?role=&roundType=&page=&size=

Filters optional (role is case-insensitive; an unknown role is 400).

```json
{
  "content": [
    { "sessionId": 3, "role": "Java Backend Developer", "roundType": "TECHNICAL", "difficulty": "JUNIOR", "mode": "PRACTICE",
      "ended": true, "startedAt": "2026-10-08T12:10:00", "contentScore": 35, "fluencyScore": 50, "grammarScore": 45, "vocabularyScore": 50 }
  ],
  "page": 0, "size": 20, "totalElements": 1, "totalPages": 1
}
```

---

## Dashboard

No AI calls; fast. Series are arrays of `{ date, ... }` objects ready for Recharts (`<LineChart data={skills}>` with
`dataKey="fluency"` etc.). Days without activity are omitted, so use a time axis or fill gaps on the client.
`range` is `30d` (default, includes today), `90d` or `all`; anything else is 400. A new user gets the same shapes
with `[]`, `0` and `null`.

Counts use finished sessions only (sessions closed automatically without any user message are not counted).

### GET /api/dashboard/summary

```json
{
  "name": "Priya Sharma",
  "currentLevel": "B1",
  "levelTestRequired": false,
  "latestAssessment": {
    "level": "B1", "type": "WEEKLY", "fluencyScore": 51, "grammarScore": 45, "vocabularyScore": 48,
    "pronunciationScore": null, "assessedAt": "2026-10-01T09:00:00"
  },
  "levelProgress": {
    "currentLevel": "B1", "nextLevel": "B2", "averageScore": 51, "basedOnScores": 5,
    "bandStart": 41, "nextLevelStartsAt": 61, "progressPercent": 50, "pointsToNextLevel": 10
  },
  "levelRecheckDue": true,
  "streak": { "displayStreak": 3, "currentStreak": 3, "longestStreak": 6, "lastActiveDate": "2026-10-08" },
  "today": { "date": "2026-10-08", "dailyWordsLearned": 2, "dailyWordsAssigned": 5, "dailyWordsGoal": 5, "practiceMinutes": 15 },
  "totals": {
    "sessionsByMode": { "CONVERSATION": 3, "INTERVIEW": 3, "LEVEL_TEST": 1 },
    "sessions": 7, "practiceMinutes": 80, "minutesSpoken": 0.3, "wordsLearned": 5, "interviewsCompleted": 2
  },
  "thisWeek": { "weekStart": "2026-10-05", "sessions": 3, "practiceMinutes": 45 }
}
```

- `levelTestRequired`: no level yet; send the user to the level test.
- `levelProgress` (null without a level/assessment): `averageScore` is the mean of fluency, grammar and vocabulary
  over the latest assessment and every scored conversation/interview since then (`basedOnScores` of them);
  `progressPercent = (averageScore - bandStart) / (nextLevelStartsAt - bandStart)`, clamped 0-100. For C2,
  `nextLevel` is null and progress is 100.
- `levelRecheckDue`: the latest assessment is 7 or more days old: prompt the weekly re-test.
- `streak.displayStreak`: what to show; `0` when the user was last active before yesterday (the stored
  `currentStreak` only changes on the next activity). Activities: a level test, a learned daily word, a finished
  conversation/interview with at least one message.
- `today.practiceMinutes`, `totals.practiceMinutes`, `thisWeek` (Monday-Sunday) use session length;
  `totals.minutesSpoken` counts voice answers only (`speakingSeconds`).
- `totals.interviewsCompleted`: finished interviews where every main question was answered.

### GET /api/dashboard/progress?range=

```json
{
  "range": "30d", "from": "2026-09-09", "to": "2026-10-08",
  "skills": [
    { "date": "2026-09-20", "fluency": 40, "grammar": 36, "vocabulary": 38 },
    { "date": "2026-10-01", "fluency": 49.5, "grammar": 43.5, "vocabulary": 46.5 },
    { "date": "2026-10-08", "fluency": 60, "grammar": 54, "vocabulary": 57 }
  ],
  "interviewContent": [ { "date": "2026-09-25", "value": 50 }, { "date": "2026-10-07", "value": 40 } ],
  "levelHistory": [
    { "date": "2026-09-20", "level": "A2", "levelIndex": 2 },
    { "date": "2026-10-01", "level": "B1", "levelIndex": 3 }
  ]
}
```

`skills` averages conversations, interviews and level tests per day. `levelIndex` 1-6 (A1-C2) for a numeric axis.
`from` is `null` for `range=all`.

### GET /api/dashboard/mistakes?range=

```json
{
  "range": "30d", "from": "2026-09-09", "to": "2026-10-08",
  "byType": [
    { "type": "GRAMMAR", "count": 4 }, { "type": "WORD_CHOICE", "count": 2 },
    { "type": "PRONUNCIATION", "count": 0 }, { "type": "FILLER", "count": 0 }
  ],
  "topRepeated": [
    { "text": "i have fixed", "correctedText": "I fixed", "type": "GRAMMAR", "count": 3, "lastSeen": "2026-10-08T09:05:00" },
    { "text": "we does", "correctedText": "we do", "type": "GRAMMAR", "count": 1, "lastSeen": "2026-10-07T18:06:00" }
  ],
  "weeklyTrend": [
    { "weekStart": "2026-09-28", "mistakes": 0, "sessions": 2, "mistakesPerSession": 0 },
    { "weekStart": "2026-10-05", "mistakes": 5, "sessions": 3, "mistakesPerSession": 1.67 }
  ]
}
```

- `byType` always lists all 4 types; it and `topRepeated` include daily word practice mistakes.
- `topRepeated` (max 10): the same mistake written differently ("I have fixed", "I have fixed.", "i have  fixed")
  is grouped; `text` is the normalised form and `correctedText` the most common correction.
- `weeklyTrend`: mistakes made in sessions divided by finished sessions, per week (Monday start); daily word
  practice is not included.

### GET /api/dashboard/fluency?range=

```json
{
  "range": "30d", "from": "2026-09-09", "to": "2026-10-08",
  "fillersPerSession": [ { "date": "2026-10-06", "value": 4, "sessions": 1 }, { "date": "2026-10-08", "value": 2, "sessions": 1 } ],
  "fillersPerMinute": [ { "date": "2026-10-08", "value": 10 } ],
  "wordsPerMinute": [ { "date": "2026-10-08", "value": 120 } ],
  "topFillerWords": [ { "word": "um", "count": 3 }, { "word": "actually", "count": 1 }, { "word": "basically", "count": 1 } ]
}
```

`fillersPerMinute` and `wordsPerMinute` only have points for days with voice answers (`speakingSeconds`).

### GET /api/dashboard/interviews

```json
{
  "byRole": [
    { "name": "Frontend Developer", "interviews": 1, "averageContentScore": 50 },
    { "name": "Java Backend Developer", "interviews": 2, "averageContentScore": 55 }
  ],
  "byRoundType": [
    { "name": "HR", "interviews": 1, "averageContentScore": 70 },
    { "name": "TECHNICAL", "interviews": 2, "averageContentScore": 45 }
  ],
  "recent": [
    { "sessionId": 3, "date": "2026-10-07", "role": "Java Backend Developer", "roundType": "TECHNICAL", "contentScore": 40 }
  ],
  "weakestRoundType": { "name": "TECHNICAL", "interviews": 2, "averageContentScore": 45 }
}
```

Averages use finished, scored interviews. `recent` is the last 5 (contentScore may be `null` for an interview ended
without answers). `weakestRoundType` needs at least 2 interviews in that round type, else `null`.

### GET /api/dashboard/weak-areas

```json
{
  "weaknesses": [
    { "text": "Concrete examples", "count": 2, "lastSeen": "2026-10-07T18:20:00" },
    { "text": "Verb tenses", "count": 2, "lastSeen": "2026-10-06T10:10:00" },
    { "text": "Articles", "count": 1, "lastSeen": "2026-10-08T09:15:00" }
  ],
  "topMistakeTypes": [ { "type": "GRAMMAR", "count": 4 }, { "type": "WORD_CHOICE", "count": 2 } ],
  "mistakeTypesFrom": "2026-09-09"
}
```

`weaknesses` combines the stored weaknesses of the 5 most recent level tests / scored sessions, most frequent
first. `topMistakeTypes` is the top 3 mistake types since `mistakeTypesFrom` (last 30 days).

---

## Background behaviour

- **Abandoned sessions** (every 10 minutes): a conversation or interview with no new message for 30 minutes is ended
  as if the user had ended it at their last message: scored if they wrote anything (the streak counts the day of
  that message), otherwise just closed. A level test not submitted within 24 hours is closed. A later message,
  answer or submit to such a session returns 409; the results are available through the normal `GET` endpoints.
  The frontend should still call `/end` when the user finishes, to show results immediately.
- **AI fallback**: each AI call tries several models in order (Groq first, then a second Groq model, then
  Gemini). The client only sees 502/503 when all of them fail.
- **Filler words** are detected by the server (not the AI) and stored per message.

## Enums and limits

| Enum | Values |
|---|---|
| CefrLevel | `A1`, `A2`, `B1`, `B2`, `C1`, `C2` |
| AssessmentType | `INITIAL`, `WEEKLY` |
| MistakeType | `GRAMMAR`, `WORD_CHOICE`, `PRONUNCIATION`, `FILLER` |
| WordCategory | `EVERYDAY`, `TECH`, `INTERVIEW` |
| DailyWordStatus | `PENDING`, `LEARNED` |
| MessageSender | `USER`, `AI` |
| RoundType | `HR`, `TECHNICAL`, `PROJECT` |
| InterviewDifficulty | `FRESHER`, `JUNIOR`, `MID` |
| InterviewMode | `PRACTICE`, `MOCK` |

| Limit | Value |
|---|---|
| Password | 8-72 characters |
| Level test answer | 20-2000 characters, all 5 required |
| Daily word sentence | at least 5 words, at most 300 characters |
| Conversation message | 1-1000 characters, 30 user messages per session |
| Interview answer | 1-2000 characters; 3-8 main questions; at most 2 follow-ups in a row |
| Corrections per turn | at most 5 |
| speakingSeconds | 1-600 per message |
| Page size | 1-50 (default 20) |
| Token lifetime | 24 hours |
| Inactivity before auto-end | 30 minutes (level tests: 24 hours) |
