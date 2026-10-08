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
- AI: Spring AI (OpenAI-compatible client). Main LLM: Groq. Backup: Cerebras (automatic fallback if Groq fails or hits rate limit)
- Database: Neon (serverless PostgreSQL), Spring Data JPA
- Auth: Spring Security + JWT (to be added)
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
- Secrets only via environment variables (DB_URL, DB_USERNAME, DB_PASSWORD, GROQ_API_KEY, CEREBRAS_API_KEY). Never hardcode or commit them- AI system prompts must restrict the AI to English learning and software engineering interview topics only
- AI scoring responses must be requested as JSON so they can be stored
- Keep changes small and focused; explain what was changed
- Daily words are AI-generated (5 per day per user, one AI call), based on user level and past mistakes, then saved to the words table

## Current progress
- [x] Spring Boot project created
- [x] Connected to Neon PostgreSQL
- [x] Pushed to GitHub
- [x] Entities and database design
- [ ] JWT authentication
- [ ] Spring AI + Gemini integration
- [ ] Level detection
- [ ] Daily words
- [ ] Conversation practice
- [ ] Interview practice
- [ ] Dashboard APIs
- [ ] React frontend