# TalkStack

AI web app to help software engineers improve spoken English and practice job interviews.
The user talks to the AI by voice; the app tracks progress on a personal dashboard.

## Core features
- Auto English level detection (CEFR A1–C2), re-checked weekly
- AI adapts vocabulary, sentence complexity and speaking speed to the user's level
- Daily 5 words/phrases picked slightly above the user's level
- Voice conversation practice with grammar and word-choice corrections
- Interview practice for software engineering roles (HR, technical, project rounds)
- Personal dashboard: level, fluency, pronunciation, grammar, filler words, words learned, streak, interview scores
- Personal mistake book (what the user said vs. better version)

## Repository layout (monorepo, git root = this folder)
- backend/   – Spring Boot API (Java 25, Maven). Its .env and .env.example live here
- frontend/  – React + Vite + TypeScript app
- docs/      – API.md (API reference for the frontend), DESIGN.md (design system), screenshots/
- CLAUDE.md  – this file

## Shared rules
- Keep changes small and focused; explain what was changed
- Secrets only via environment variables; local values in backend/.env (git-ignored, see backend/.env.example). Never hardcode or commit them. Every key uses the TALKSTACK_ prefix so it can't clash with Windows variables from other projects
- All API routes start with /api/. docs/API.md is the contract between backend and frontend: update it (and regenerate the frontend API types) whenever an endpoint changes
- Dates and times are Asia/Kolkata everywhere ("today", weeks start on Monday)
- Verify with the automated tests (backend: ./mvnw test; frontend: npm run check and npm run build). Make real AI calls only to check prompt quality
- Commit locally; push only when asked

## Backend (backend/)

### Commands (run from backend/)
- `./mvnw test` – all tests (no API keys, no Neon, no Docker needed); coverage report in backend/target/site/jacoco/index.html
- `./mvnw spring-boot:run` – run the API on http://localhost:8080 (needs backend/.env)
- `SPRING_PROFILES_ACTIVE=dev ./mvnw spring-boot:run` – same plus OpenAPI at /v3/api-docs and Swagger UI at /swagger-ui.html (Authorize with a JWT)
- Remove automated-test accounts (e2e.*, shots.*, dbg*, c.*, p.* at example.com) from the database: see TestAccountCleanupRunner (dev profile; `=dry-run` lists them first). Runs once and exits, even while the API is running

### Tech stack
- Java 25, Spring Boot 4, Maven
- AI: Spring AI 2.0 (OpenAI-compatible client, built on the openai-java SDK). Providers: Groq and Google Gemini (talkstack.ai.providers.*). Each task (AiTask: SCORING, GENERATION, CONVERSATION, INTERVIEW) has an ordered model chain in application.properties (talkstack.ai.chains.*, entries `provider:model[@reasoning-effort]`): scoring, generation and interview = groq openai/gpt-oss-120b -> groq qwen/qwen3.8-27b -> gemini gemini-3.5-flash; conversation = groq openai/gpt-oss-20b -> groq qwen/qwen3.8-27b@none -> gemini gemini-3.5-flash. AiChatService tries each model in order; any error, 429, timeout, empty reply or invalid JSON moves to the next. Model calls go through AiModelGateway (SpringAiModelGateway in production)
- Database: Neon (serverless PostgreSQL), Spring Data JPA
- Auth: Spring Security + JWT (stateless, Bearer token; TALKSTACK_JWT_SECRET is Base64, at least 256 bits)
- Speech: Browser Web Speech API (phase 1), Azure Speech (phase 2)

### Package structure (com.talkstack.talkstack_backend)
- controller/  – REST controllers
- service/     – business logic
- repository/  – JPA repositories
- entity/      – JPA entities
- dto/         – request/response DTOs
- config/      – configuration classes
- security/    – JWT and security config
- ai/          – AI clients and system prompts
- exception/   – custom exceptions and global handler

### Coding rules
- Use constructor injection (Lombok @RequiredArgsConstructor), no field @Autowired
- Never expose entities in API responses; always use DTOs
- Validate request DTOs with jakarta.validation annotations
- Secret keys: TALKSTACK_DB_URL, TALKSTACK_DB_USERNAME, TALKSTACK_DB_PASSWORD, TALKSTACK_JWT_SECRET, TALKSTACK_GROQ_API_KEY, TALKSTACK_GEMINI_API_KEY. backend/.env is read from the working directory (backend/ or the repo root)
- AI system prompts must restrict the AI to English learning and software engineering interview topics only
- AI scoring responses must be requested as JSON so they can be stored. Use AiChatService.scoreForEntity for assessment/scoring (temperature 0 on both providers); use conversationForEntity for conversation turns (fast model), interviewForEntity for interview turns and chatForEntity (default temperature) for generated content. Save which provider and which exact model graded a result (AiEntityReply.provider() / model())
- Daily words are AI-generated (5 per day per user, one AI call), based on user level and past mistakes, then saved to the words table (existing Word rows are reused case-insensitively; a user never gets the same word twice)
- "Today" uses the app timezone (talkstack.timezone=Asia/Kolkata): inject the Clock bean and use LocalDate.now(clock), never LocalDate.now(). TimeConfig also sets the JVM default timezone to it, so Hibernate @CreationTimestamp values and clock-based times are in the same zone
- Long AI calls run outside DB transactions; save results afterwards in one transaction that re-checks state under a row lock
- Streak: StreakService also maintains longestStreak; the dashboard shows the streak as 0 when lastActiveDate is before yesterday. Call StreakService.recordActivity(user) inside the save transaction of every practice activity (level test submit, daily word LEARNED, conversation end with at least 1 message)
- Filler words and daily word usage are detected server-side (TextAnalysis), not by the AI. Filler words are stored per USER message (fillerWordCount + fillerWords, via SessionMessage.withFillerWords()); FillerWordBackfill fills older rows at startup
- Abandoned sessions: AbandonedSessionJob (every 10 min, talkstack.jobs.*) ends conversations / interviews with no message for 30 min via ConversationService / InterviewService.finish(..., endedAt = last message, autoClosed = true): scored if they have user messages (max 5 scored per run, failures retried next run, closed unscored after 24 h), streak counted on the day of the last message. Level tests left open for 24 h are closed. Unscored auto-closed sessions are excluded from dashboard counts. Scheduling is off in tests (talkstack.jobs.enabled=false); tests call job.run()
- Spoken-practice turns (conversation, interview) share PracticeTurnSupport: one read transaction, text checks, correction overlap guard, and saving behind a conditional UPDATE. Add new turn-based features on top of it instead of copying the logic
- Interview progress (main questions answered, follow-up or not, max 2 follow-ups in a row) is decided by the server and saved with a compare-and-set UPDATE; the AI only proposes follow-ups. MOCK interviews hide evaluations until the end
- Free tiers: Groq gpt-oss-120b allows 8000 tokens/minute shared by interview turns and all scoring (~2000 tokens per interview turn); Gemini free tier has a daily request quota per model. Pace AI-heavy tests
- Swagger UI only with the dev profile (application-dev.properties)
- Testing: profile "test" uses in-memory H2 (PostgreSQL mode) and FakeAiModelGateway, which returns scripted replies, invalid JSON, errors or 429s per call and records every call (model, prompt, temperature). Integration tests extend support/IntegrationTestBase (MockMvc + Spring Security, clean DB, movable clock)
- Database code must work on both PostgreSQL and H2: use JPQL / derived queries, no native SQL
- Dashboard (DashboardService + DashboardQueries): no AI calls; aggregate in JPQL (day buckets with cast(x as LocalDate)), weeks start on Monday, a few queries per endpoint (guarded by a statement-count test), empty users get empty arrays / zeros / nulls
- Each DB round trip to Neon costs ~60 ms (every query and every transaction commit). On hot paths (conversation turns): do all reads in one transaction, fetch related entities with join fetch, use getReferenceById instead of re-loading, and prefer one conditional UPDATE over lock + re-check + save

## Frontend (frontend/)

### Commands (run from frontend/)
- `npm install` – once
- `npm run dev` – Vite on http://localhost:5173; /api is proxied to the backend on http://localhost:8080 (TALKSTACK_API_PROXY overrides the target; the proxy drops the Origin header, so any dev port passes the backend's CORS check)
- `npm run check` – type-check + ESLint + Prettier check + unit tests (Vitest, src/**/*.test.ts); `npm run format` fixes formatting; `npm run test:watch` while developing
- `npm run build` – type-check and production build into dist/
- `npm run api:types` – regenerate src/api/schema.d.ts from the running backend (start it with the dev profile first); commit the result
- `npm run e2e` – Playwright tests in e2e/*.e2e.ts against the real backend + Vite (both started if not running; AI endpoints are mocked per test, so no AI keys or quota are used). Uses the installed Edge on Windows
- `npm run screenshots` – regenerates docs/screenshots (e2e/screenshots.spec.ts); `SHOTS=name1,name2` limits it
- E2E_BASE_URL / E2E_API_URL point e2e and screenshots at another stack (e.g. Vite 5174 + a backend on 8081 while 5173/8080 run older code); the started servers then use those ports

### Tech stack
- React 19 + Vite + TypeScript (strict, noUncheckedIndexedAccess), React Router, TanStack Query, Tailwind CSS 4, shadcn/ui (Radix), Framer Motion, Recharts, lucide-react, sonner (toasts)
- Fonts self-hosted via @fontsource-variable (Bricolage Grotesque, Inter, JetBrains Mono)

### Structure (src/)
- api/ – client.ts (fetch wrapper), endpoints.ts, types.ts (friendly names for generated types), schema.d.ts (generated, never edit), query-client.ts
- components/ui/ – design-system primitives (shadcn-based); components/shared/ – app-level components (VoiceOrb, LevelBadge, StatTile, ...)
- features/ – feature logic grouped by feature; pages/ – route components; hooks/; lib/; styles/globals.css (design tokens)

### Rules
- API types come from the generated schema (src/api/types.ts), never hand-written copies of backend DTOs
- API client: JWT in localStorage (talkstack.token) on every request; a 401 with a token clears it and goes to /login; ApiError.fieldErrors map onto form fields (features/auth/use-auth-form.ts)
- Use the design tokens from docs/DESIGN.md (Tailwind classes like bg-surface, text-coral-strong); no raw hex colours in components
- Accessibility: visible focus, aria-label on icon-only buttons, colour never the only signal, respect prefers-reduced-motion
- Buttons: coral only for the primary speaking action of a view (start conversation / interview / level test, mic), ink for neutral main actions (docs/DESIGN.md)
- Voice: useSpeechRecognition / useSpeechSynthesis (hooks/) wrap the Web Speech API; AnswerInput is the one component for speak-or-type answers (mic + VoiceOrb, live transcript, editable text, type fallback). Settings (accent en-IN/en-US, input mode, read aloud, mic explainer shown) live in lib/voice-settings.ts. Speech only starts from a user gesture (browser autoplay rules)
- Daily words (features/daily-words, /app/daily-words with ?view=all for history): a learned word is written into the today query at once (the card flips), then dashboard, history and me are invalidated; practice errors never lose the sentence (503/502 retry, 400 on the field, 409 already learned = learned). Five cards share one coral CTA in the header ("Practise <next word>"); cards use outline Practise buttons. Practice sentence rule mirrors the API: >= 5 words (lib/words countWords), <= 300 characters
- Shared practice core (features/practice): turn-core.ts (turn phases, ChatMessage, matching/marking corrections, practice error mapping), Transcript, Composer, session-store (sessionStorage id per kind), Elapsed, result-parts (ScoreRings, PointsCard, StreakChip). Conversation and interview build on it; new turn-based screens should too, not copy it
- Conversation (features/conversation, /app/conversation and /app/conversation/:id for a past one): the turn flow is a pure reducer (conversation-machine.ts on top of turn-core: ai-speaking -> idle -> recording -> review -> sending), side effects live in use-conversation.ts. Push-to-talk only: starting the mic or sending always stops the coach's voice first. A failed send puts the text back in the input. The session id is in sessionStorage; a refresh restores it from GET /api/conversations/{id} (corrections are matched to messages by originalText). Topics come from GET /api/conversations/topics?level= (backend ConversationTopics)
- Interview (features/interview, /app/interview and /app/interview/:id read-only review): interview-machine.ts adds the phases feedback (PRACTICE, after each answer) and closing (last answer: closing remark is spoken, then the interview is ended and scored); "Question n of m" = mainAnswered (+1 unless a follow-up); the server decides follow-ups and completion. MOCK shows no feedback until the results. The last setup is remembered (talkstack.interviewSetup), the optional 2-minute answer timer too (talkstack.answerTimer). Roles mirror the backend's InterviewRoles in options.ts: keep them in step
- Level test (features/level-test): useLevelTest state machine; answers in sessionStorage until graded; 503/502 keep answers for retry; 409 shows the saved result or restarts a closed session with the same answers; after a result, update the me query so the level gate opens at once
- Routing (src/App.tsx): every page is a lazy route (own chunk; keep the main bundle well under 500 kB). RequireAuth is the only redirect to /login (it passes `from` and, after a 401, `sessionExpired`); GuestOnly is the only redirect after login/register (back to `from`, else /app); RequireLevel sends users without a level to /app/level-test. Pages never navigate after auth themselves, so redirects can't race
- Screenshots of the main screens (1440px and 390px, light and dark) live in docs/screenshots/; refresh them with `npm run screenshots` when a screen changes visibly
- e2e fakes for conversations, interviews (stateful fakeInterviewApi) and browser speech live in e2e/fakes.ts. window.speechSynthesis is a read-only getter: install fakes with Object.defineProperty, not assignment
- e2e: accounts use e2e./shots. @example.com emails (e2e/support.ts); mock routes with mockApi (answers until switched off: StrictMode in dev sends requests twice, so one-shot mocks get used up by the aborted first request). Never proxy with route.fetch() (breaks on the aborted request); give an account a level with mockLevel
- Unit tests: Vitest + Testing Library (src/test/setup.ts cleans up after each test). In beforeEach use a block body: a function returned from beforeEach runs as teardown (`beforeEach(() => mock.mockReset())` calls the mock after every test)

## Current progress
- [x] Spring Boot project created
- [x] Connected to Neon PostgreSQL
- [x] Pushed to GitHub
- [x] Entities and database design
- [x] JWT authentication
- [x] Spring AI + Groq integration (Gemini fallback)
- [x] Level detection: /api/level-test/start, /{sessionId}/submit (one AI call, structured JSON output), /history. First assessment is INITIAL, later ones WEEKLY
- [x] Daily words: GET /api/daily-words/today, POST /{id}/practice (graded at temperature 0; any standard meaning of the word is accepted, correct = AI returned no issues), GET /history (paginated, status filter)
- [x] Conversation practice (text): /api/conversations start, {id}/messages, {id}/end, {id}, list. Max 30 user messages per session, up to 5 non-overlapping corrections per turn; scored at temperature 0 on the strong model
- [x] Interview practice: /api/interviews start, {id}/answers, {id}/end, {id}, list (filters role, roundType). Roles in InterviewRoles; PRACTICE and MOCK modes; 3-8 main questions
- [x] Per-task model fallback chains; automated tests with a fake AI on H2
- [x] Dashboard APIs: /api/dashboard summary, progress, mistakes, fluency, interviews, weak-areas (range=30d|90d|all)
- [x] Backend wrap-up: abandoned-session job, filler words per message, Swagger UI (dev profile), docs/API.md
- [x] Monorepo: backend/ + frontend/ with root CLAUDE.md and docs/
- [x] Conversation topics endpoint: GET /api/conversations/topics?level= (defaults to the user's level, else B1)
- [ ] React frontend (in progress)
  - Done: scaffold (Vite, TS strict, Tailwind, TanStack Query, generated API types, API client), design system (docs/DESIGN.md, /dev, /dev/orb), landing page, register / login with session-expiry flow, app shell (sidebar + mobile bottom nav, level and streak, user menu with dark mode and speech accent), protected routes and level gate, 404 / route error pages, voice foundation (speech hooks, AnswerInput, mic explainer), daily words (today's five, practice panel, celebration, history), conversation (topic picker, push-to-talk voice turns, corrections panel/drawer, summary, history, refresh restore), interview (setup, spoken questions, practice feedback cards, mock mode, results with question-by-question review, history with filters, refresh restore), level test flow (intro, questions read aloud, analysing, results, history, weekly re-test), dashboard (Today hero, stats, today's words, top mistakes, focus areas, level progress), Playwright e2e + screenshot suites, Vitest unit tests
  - Left: mistake book, dashboard charts (/api/dashboard/progress, fluency, interviews), pronunciation (Azure Speech, phase 2)
