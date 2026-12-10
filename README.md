# cl1ck

A Christmas-themed photo booth website. You start a booth (solo, duo or group),
take a few photos, and get a photo strip you can save as PDF or JPEG, or print.
Duo and group sessions can share a live link so people who are far away can join
and appear in the same photo.

Status: setup phase (Phase 0). The app itself comes in Phase 1.

## Requirements

- Node.js 20 or newer (tested with v26.5.1)
- npm
- Git

## Getting started

1. Install dependencies: `npm install`
2. Create your env file: copy `.env.example` to `.env` and fill in your Supabase
   and LiveKit values
3. Start the dev server: `npm run dev`
4. Open http://localhost:3000

Never commit `.env` — it holds secrets. `.env.example` is committed instead.

## Project structure

- `app/` — pages and routes
- `components/` — UI pieces
- `lib/` — data access and helpers
- `supabase/migrations/` — database changes
- `public/` — static files

## Documentation

- `BRAIN.md` — what we are building (objectives, decisions, status)
- `REQ.md` — how we build it (rules A1–A11 and the roadmap)

## Tests

Not set up yet — coming in Phase 2.