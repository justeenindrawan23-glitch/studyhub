# StudyHub: schema and page list (draft v1, 2026-11-28)

Written for local-first storage (IndexedDB via Dexie). The same tables map 1:1 to Supabase Postgres if you pick that: add `user_id uuid` to every table, `vector(384)` for embeddings, and row-level security.

## Database schema

Fixed seed data (in code, not editable):
- **terms**: id (`g10s1` … `g12s2`), grade (10-12), semester (1-2), label
- **subjects**: id (`math`, `english`, `chemistry`, `business`, `it`, `bindo`, `ppkn`, `agama`, `pe`, `research`), name, color, icon

Content (every row has `id`, `createdAt`, `updatedAt`):

| Table | Key fields |
|---|---|
| **resources** | termId, subjectId, type (pdf, image, docx, pptx, link, youtube, text), title, chapter, tags[], fileBlobId?, url?, extractedText, status (pending, extracted, embedded, failed), contentHash (so a file is never processed twice), summary?, summaryAt? |
| **files** | id, blob, mime, size (raw uploads, kept apart so lists stay fast) |
| **chunks** | resourceId, termId, subjectId, idx, text (~300-500 tokens), tokenCount, embedding (Float32Array), page? |
| **chats** | termId? and subjectId? (both empty = global chat), title, rollingSummary, summarizedUpTo (message idx) |
| **messages** | chatId, role (user, assistant), content, mode (explain, steps, example, quiz, summarize, check), deep (bool), sourceChunkIds[], fromGeneralKnowledge (bool), inputTokens, outputTokens, cachedTokens, expandedFromId? |
| **answerCache** | scope (subject+term or global), question, questionEmbedding, answer, mode, hits |
| **notes** | termId, subjectId, title, markdown (with LaTeX), tags[] |
| **flashcards** | termId, subjectId, resourceId?, chapter, front, back, SM-2 fields: ease (2.5), interval (days), reps, due (date), lapses |
| **reviews** | cardId, grade (0-5), reviewedAt |
| **quizzes** | termId, subjectId, chapter, sourceResourceIds[], questions[] {type: mcq or short, prompt, options[], answer, explanation} |
| **quizAttempts** | quizId, subjectId, answers[], score, total, weakTopics[], takenAt |
| **gradeComponents** | termId, subjectId, name (assignments, midterm, final, project), weight (%) |
| **assessments** | componentId, name, score, maxScore, date |
| **gradeTargets** | termId, subjectId, target (e.g. 85) |
| **tasks** | termId, subjectId, type (homework, test, project), title, dueAt, remindAt[], done |
| **studySessions** | subjectId, termId, startedAt, minutes, kind (pomodoro, manual) |
| **usage** | date, model, inputTokens, outputTokens, cachedTokens, feature (chat, summary, flashcards, quiz) |
| **settings** | lastTermId, theme, dailyTokenBudget, warnAt (0.8), language default |
| **sources** (Project Research) | termId, type (book, web, journal), author, title, year, url, publisher, citationStyle, notes |
| **outlineItems** (Project Research) | termId, parentId?, order, heading, body |
| **researchChecklist** (Project Research) | termId, label, done, dueAt? |

## Page list (Next.js App Router)

| Route | What it shows |
|---|---|
| `/` | Home dashboard: streak, time per subject, quiz accuracy, weak topics, upcoming deadlines, today's flashcard queue |
| `/t/[term]` | Subject grid for a term (color + icon cards). Term switcher in the top bar on every page |
| `/t/[term]/[subject]` | Subject home with tabs below |
| `…/[subject]/resources` | List, upload, tags, chapter filter |
| `…/[subject]/resources/[id]` | Built-in PDF/image viewer, extracted text, summary button |
| `…/[subject]/notes` and `/notes/[id]` | Markdown + LaTeX editor with live preview |
| `…/[subject]/flashcards` | Decks by chapter, generate from chapter, review session |
| `…/[subject]/quizzes` and `/quizzes/[id]` | Generate, take, review, score history |
| `…/[subject]/tasks` | Tasks for this subject |
| `…/[subject]/chat` | Subject + term chat with mode buttons and Deep think toggle |
| `…/research/tools` | Project Research only: sources, outline builder, checklist |
| `/chat` | Global chat |
| `/review` | Daily flashcard queue across all subjects |
| `/grades` | Grade tracker: weights, current grade, score needed for target |
| `/calendar` | Tasks and deadlines calendar |
| `/timer` | Pomodoro, logs time per subject |
| `/search` | Search across resources, notes, flashcards |
| `/settings` | Theme, token budget, usage meter details, export/import backup |

Server routes (the only place the API key lives): `/api/chat`, `/api/summarize`, `/api/flashcards`, `/api/quiz`, `/api/embed` (only if a cloud embedding provider is chosen).

## Token-saving design for chat
1. Embed the question, check `answerCache` (cosine ≥ 0.93, same scope and mode). Hit means no AI call.
2. Else take top 4 chunks by cosine from this subject + term.
3. Send: cached system prompt (short, fixed) + cached subject block + top chunks + rolling summary + last 4 messages + question. `max_tokens` 300 (Explain more: 700, Deep think: 1000).
4. Every 10 messages, a cheap call updates the rolling summary.
5. Log usage, block calls when the daily budget is hit, warn at 80%.
