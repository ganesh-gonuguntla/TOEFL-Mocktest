# MockBand

> **Unofficial practice tool. Not affiliated with or endorsed by ETS.**

MockBand is an end-to-end practice simulator for the TOEFL iBT format in use since 21 January 2026 (fixed section order: Reading, Listening, Writing, Speaking; two-stage adaptive Reading and Listening; 1–6 estimated band scale).

It ships with **143 original seed items** covering a complete exam on every adaptive path (`m1`, `m2_upper`, and `m2_lower`), so the entire app runs locally with **no API key required**.

## Features Implemented

- **Monorepo**: `/shared` (blueprint, scoring, Zod schemas, transforms, state machine), `/server` (Express + Prisma + SQLite/PostgreSQL), `/client` (React 19 + TypeScript + Vite + React Router + Zustand + Tailwind CSS v4).
- **Auth & Guest Mode**: Email/password registration and sign-in (`bcryptjs`, `httpOnly` cookie `mb_session`) plus scoped guest mode (`mb_guest` cookie).
- **Exam Engine & Server-Owned Timers**:
  - Explicit state machine: `check -> directions -> task -> module_routing -> next_section -> results`.
  - Server owns every deadline; client displays clock-offset-corrected countdown with Hide/Show toggle and warning state (last 5 min, or last 10 s for short tasks).
  - Autosave on every change, refresh resumes the exact question and remaining time, answers past `deadline + 3s grace` are rejected.
  - Answer keys are never returned before attempt submission (`GET /api/attempts/:id/results` returns `409` while `in_progress`).
  - Back and Review work within a Reading module only; Listening, Speaking, and timed Writing cannot be revisited.
  - **Exam mode** (strict: no pause, no replay, no feedback until submission) and **Practice mode** (section or task-type filter, pause, audio replay, inline explanations).
- **All 4 Sections & 12 Task Types**:
  - **Reading** (50 items, ~30 min, two-stage adaptive): *Complete the Words* (intact first sentence, 10 blanks generated in code, one input box per missing letter with auto-advance/backspace/paste), *Read in Daily Life* (styled email, text chain, menu, schedule, notice, memo cards), *Academic Passage* (split-pane serif typography).
  - **Listening** (47 items, ~29 min, two-stage adaptive): *Listen and Choose a Response* (audio-only, text hidden), *Conversation*, *Announcement*, *Academic Talk* using `TTSProvider` (`SpeechSynthesis` with distinct speaker voices & US/UK/AU accents).
  - **Writing** (12 items, ~23 min): *Build a Sentence* (drag-and-drop AND tap/click chunk placement, 6-min shared timer), *Write an Email* (3 bullets, To/Subject, 7 min), *Academic Discussion* (professor + 2 student posts, live word count & 100-word guidance, 10 min).
  - **Speaking** (11 items, ~8 min): *Listen and Repeat* (7 rising-length sentences with custom SVG illustration, play once, auto-record 8–12 s), *Take an Interview* (4 questions, no prep, immediate 45 s recording). Uses `MediaRecorder` with live level meter and optional Groq Whisper transcription.
- **LLM Question Generation & Quality Gate**:
  - `LLMProvider` interface with `GeminiProvider` (`GEMINI_MODEL`, default `gemini-3.1-flash-lite`) and `GroqProvider` fallback (`GROQ_MODEL`, default `llama-3.3-70b-versatile`).
  - Serial request queue, exponential backoff on HTTP `429`, strict Zod validation, near-duplicate rejection by token/shingle similarity, and a second blind MCQ quality-gate call that rejects disagreeing or ambiguous items.
  - Code (never the LLM) deletes letters for *Complete the Words* and shuffles chunks/options.
  - "Report this question" modal pauses reported items from rotation and queues them for review on `/bank`.
- **Scoring & Results**:
  - Deterministic immediate scoring for Reading, Listening, Build a Sentence, and Listen & Repeat (code-based Levenshtein word diff).
  - Low-temperature LLM rubric scoring (prompt-injection hardened, Zod-validated) for Email, Academic Discussion, and Interview.
  - If AI scoring is unavailable or fails, affected sections show **Pending**, everything is saved, retries are queued automatically, and no overall band is shown until all four sections are scored.
  - Results page shows estimated bands, raw scores, CEFR levels, Lower Module 2 band cap notice, pronunciation/intonation disclaimer, three weakest skills, timing breakdown, expandable question reviews, and attempt history with progress chart (`/history`).

## Quick Start (Local SQLite)

```bash
npm install
npm run build -w shared
cd server
npx prisma generate
npx prisma db push
npx tsx src/seed/seed.ts
cd ..
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001` (health check: `GET /api/health`)

## Environment Variables

Copy `.env.example` to `server/.env` and configure any optional keys:

- `DATABASE_URL` — `file:./dev.db` locally, or PostgreSQL URL in production.
- `SESSION_SECRET` — long random string in production.
- `CLIENT_ORIGIN` — comma-separated CORS allow-list (default `http://localhost:5173`).
- `GEMINI_API_KEY` / `GEMINI_MODEL` — optional Gemini free-tier generation & scoring.
- `GROQ_API_KEY` / `GROQ_MODEL` / `GROQ_WHISPER_MODEL` — optional Groq fallback & Whisper transcription.

## Tests & Build

```bash
npm run lint
npm run test
npm run build
```

Test suites currently cover:
- `shared/src/scoring.test.ts` (19 tests): every band conversion boundary, lower Module 2 cap, `.25/.75` rounding, CEFR, Complete the Words transform & exact spelling, Listen & Repeat word diff, fluency metrics, shuffling, near-duplicate detection, and state machine transitions.
- `server/src/server.test.ts` (5 tests): adaptive routing on both upper (`>=60%`) and lower (`<60%`) paths, answer-key leak prevention, deadline + 3 s grace rejection, LLM 429 fallback & schema rejection, blind MCQ quality gate rejection, and `Pending` scoring state on AI failure.
- `client/src/smoke.test.ts` (1 test): shared blueprint & scoring integration.

## Production Deployment (Docker + PostgreSQL)

1. Switch `provider = "sqlite"` to `provider = "postgresql"` in `server/prisma/schema.prisma`.
2. Set `SESSION_SECRET`, `CLIENT_ORIGIN`, and optional LLM keys in your environment.
3. Run:

```bash
docker compose up --build -d
```

Then run `npx prisma db push` and `npx tsx src/seed/seed.ts` inside the `server` container if initializing a fresh database. (The server also auto-seeds on boot if empty.)

## License

MIT — see [LICENSE](./LICENSE).
