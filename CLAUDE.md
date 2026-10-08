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

## Tech stack
- Backend: Java 25, Spring Boot, Maven
- AI: Spring AI 2.0 (OpenAI-compatible client, built on the openai-java SDK). Main LLM: Groq (`openai/gpt-oss-120b` for scoring, assessment and generation; faster `openai/gpt-oss-20b` for conversation turns; `openai/gpt-oss-120b` at default (medium) reasoning effort for interview turns, because judging technical answers needs the stronger model. Per-task models are set by talkstack.ai.groq.conversation.* and talkstack.ai.groq.interview.*). Backup: Google Gemini (`gemini-3.5-flash`, free tier). Automatic fallback to Gemini if Groq errors, hits a rate limit (429) or times out (15s). Model names live in application.properties (`talkstack.ai.*`); the ChatClients (Groq, Groq conversation, Groq interview, Gemini) are built in ai/AiConfig because auto-config supports only one provider
- Database: Neon (serverless PostgreSQL), Spring Data JPA
- Auth: Spring Security + JWT (stateless, Bearer token; TALKSTACK_JWT_SECRET is Base64, at least 256 bits)
- Speech: Browser Web Speech API (phase 1), Azure Speech (phase 2)
- Frontend: React (Vite) + Tailwind CSS + Recharts (separate project, to be added)

## Package structure (com.talkstack.talkstack_backend)
- controller/  – REST controllers
- service/     – business logic
- repository/  – JPA repositories
- entity/      – JPA entities
- dto/         – request/response DTOs
- config/      – configuration classes
- security/    – JWT and security config
- ai/          – AI clients and system prompts
- exception/   – custom exceptions and global handler

## Coding rules
- Use constructor injection (Lombok @RequiredArgsConstructor), no field @Autowired
- Never expose entities in API responses; always use DTOs
- Validate request DTOs with jakarta.validation annotations
- All API routes start with /api/
- Secrets only via environment variables (TALKSTACK_DB_URL, TALKSTACK_DB_USERNAME, TALKSTACK_DB_PASSWORD, TALKSTACK_JWT_SECRET, TALKSTACK_GROQ_API_KEY, TALKSTACK_GEMINI_API_KEY). Never hardcode or commit them. Local values go in .env (git-ignored); every key uses the TALKSTACK_ prefix so it can't clash with Windows variables from other projects
- AI system prompts must restrict the AI to English learning and software engineering interview topics only
- AI scoring responses must be requested as JSON so they can be stored. Use AiChatService.scoreForEntity for assessment/scoring (temperature 0 on both providers); use conversationForEntity for conversation turns (fast model), interviewForEntity for interview turns and chat / chatForEntity (default temperature) for generated content. Save which provider graded a result
- Keep changes small and focused; explain what was changed
- Daily words are AI-generated (5 per day per user, one AI call), based on user level and past mistakes, then saved to the words table (existing Word rows are reused case-insensitively; a user never gets the same word twice)
- "Today" uses the app timezone (talkstack.timezone=Asia/Kolkata): inject the Clock bean and use LocalDate.now(clock), never LocalDate.now()
- Long AI calls run outside DB transactions; save results afterwards in one transaction that re-checks state under a row lock
- Streak: call StreakService.recordActivity(user) inside the save transaction of every practice activity (level test submit, daily word LEARNED, conversation end with at least 1 message)
- Filler words and daily word usage are detected server-side (TextAnalysis), not by the AI
- Spoken-practice turns (conversation, interview) share PracticeTurnSupport: one read transaction, text checks, correction overlap guard, and saving behind a conditional UPDATE. Add new turn-based features on top of it instead of copying the logic
- Interview progress (main questions answered, follow-up or not, max 2 follow-ups in a row) is decided by the server and saved with a compare-and-set UPDATE; the AI only proposes follow-ups. MOCK interviews hide evaluations until the end
- Free tiers: Groq gpt-oss-120b allows 8000 tokens/minute shared by interview turns and all scoring (~2000 tokens per interview turn); Gemini free tier has a daily request quota per model. Pace AI-heavy tests
- Each DB round trip to Neon costs ~60 ms (every query and every transaction commit). On hot paths (conversation turns): do all reads in one transaction, fetch related entities with join fetch, use getReferenceById instead of re-loading, and prefer one conditional UPDATE over lock + re-check + save

## Current progress
- [x] Spring Boot project created
- [x] Connected to Neon PostgreSQL
- [x] Pushed to GitHub
- [x] Entities and database design
- [x] JWT authentication
- [x] Spring AI + Groq integration (Gemini fallback). Temporary test endpoint: POST /api/ai/test (remove later)
- [x] Level detection: /api/level-test/start, /{sessionId}/submit (one AI call, structured JSON output, retried once on bad JSON), /history. First assessment is INITIAL, later ones WEEKLY
- [x] Daily words: GET /api/daily-words/today, POST /{id}/practice (graded at temperature 0; any standard meaning of the word is accepted, correct = AI returned no issues), GET /history (paginated, status filter)
- [x] Conversation practice (text): /api/conversations start, {id}/messages, {id}/end, {id}, list. Max 30 user messages per session, up to 5 non-overlapping corrections per turn; scored at temperature 0 on the strong model
- [x] Interview practice: /api/interviews start, {id}/answers, {id}/end, {id}, list (filters role, roundType). Roles in InterviewRoles; PRACTICE and MOCK modes; 3-8 main questions
- [ ] Dashboard APIs
- [ ] React frontend