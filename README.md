# StudyHub

Mobile-first study app for grades 10-12 (Indonesian curriculum). Next.js App Router, TypeScript, Tailwind, shadcn-style components, IndexedDB (Dexie). No login: your data lives in your browser.

## Setup

```bash
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY to turn on AI
npm run dev                  # http://localhost:3000
```

Without `ANTHROPIC_API_KEY`, everything works except AI features, which show an "Add your API key" notice.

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
- [ ] 3. Chunking, embeddings, RAG chatbot
- [ ] 4. Notes, flashcards, quizzes
- [ ] 5. Grade tracker, tasks, timer, dashboard
- [ ] 6. PWA, offline, usage meter
