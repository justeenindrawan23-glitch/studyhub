# StudyHub

Mobile-first study app for grades 10-12 (Indonesian curriculum). Next.js App Router, TypeScript, Tailwind, shadcn-style components, IndexedDB (Dexie). No login: your data lives in your browser.

## Setup

```bash
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY to turn on AI
npm run dev                  # http://localhost:3000
```

Without `ANTHROPIC_API_KEY`, everything works except AI features, which show an "Add your API key" notice.

### Environment variables (server only)
| Name | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Turns on AI. Never exposed to the browser. |
| `STUDYHUB_PASSCODE` | Optional. The app has no login, so set this to stop strangers using your key. Enter the same code in Settings. |
| `STUDYHUB_FAST_MODEL` | Optional. Default `claude-haiku-5-5`. |
| `STUDYHUB_DEEP_MODEL` | Optional. Default `claude-sonnet-5-5` (only used when Deep think is on). |

## How the AI saves tokens
- Files are read and split into ~400-token chunks once, on your device. Embeddings run in the browser (multilingual-e5-small), so they cost nothing.
- A question sends only the top 4 matching chunks, the last 4 messages, and a rolling summary of older messages (updated every 10 messages).
- The same or a very similar question (same chat and mode) returns the saved answer with no AI call.
- Haiku with thinking off and low effort by default; `max_tokens` 350 (Explain more: 800). Deep think uses Sonnet with a 1,500 cap.
- The fixed system prompt is marked for prompt caching.
- Daily token budget with a warning at 80%; calls stop at 100%.

## Deploy (Vercel, free)
1. Import the GitHub repo at vercel.com/new.
2. Add `ANTHROPIC_API_KEY` under Settings → Environment Variables (optional).
3. Deploy.

## Structure
```
src/app/                  routes (see docs/PLAN.md for the page list)
src/app/api/              server routes, the only place the API key is read
src/components/layout/    app shell, term switcher, theme toggle
src/components/ui/        shadcn-style primitives
src/lib/constants.ts      terms, subjects, colors, icons
src/lib/db.ts             IndexedDB schema (all tables)
src/hooks/                client hooks (last term, AI status)
```

## Build progress
- [x] 1. Data model and navigation
- [x] 2. Resource upload, viewer, text extraction
- [x] 3. Chunking, embeddings, RAG chatbot
- [ ] 4. Notes, flashcards, quizzes
- [ ] 5. Grade tracker, tasks, timer, dashboard
- [ ] 6. PWA, offline, usage meter
