# BRAIN.md — cl1ck

Created: 2026-12-10 (START interview)

## Project Overview
A photo booth website called **cl1ck** (pronounced "1 click"). It works through a shared link, so people who live far away or cannot attend in person can join from their own device. Users take photos in poses, apply effects and filters together (at the same time, not one after the other), and produce a photo strip that can be printed or saved as PDF or JPEG.

## Problem and Users
- Long-distance (LDR) couples and others who cannot meet in person cannot do a shared photobooth session together.
- Also used solo by people who want to try a photobooth for free.
- Users: couples, solo/self, friends, families, events — anyone can use it, as long as they fit inside the camera's view/frame.
- Today: one person starts a booth ("duo"), generates an active link, copies it and sends it; the other person opens the link and joins. It works like a video call, but with the backgrounds removed and both people placed into one shared background.

## Objectives (General / Specific)
- General: Give long-distance people the experience of a photobooth together — a sense of being together despite being apart.
- Specific:
  - Both people end up in one photo (a shared combined shot, not two separate photos).
  - At the end, both parties get their own photo strip.

## Platform
Web — browser-based, and mobile responsive (must work well on phone screens).

## Features (MVP / Should have / Later)
Declared by client so far:
- Photo booth experience opened via a link
- Poses (structured pose options for the user)
- Effects and filters used together at the same time
- Photo strip output
- Print the photo strip
- Save the photo strip as PDF
- Save the photo strip as JPEG
- Duo mode: one person starts a session, gets an active link, sends it; the other joins via that link; both appear in one shared background (like a video call with backgrounds removed)
- Landing page explaining what cl1ck is
- Mode selection: solo, duo, group
- For duo/group: option to create a live link and send it to the other person(s)
- Choose a template: filters, assets, effects
- Upload a photo and apply it to a template with effects (client added 2026-12-10) — LATER per client
- Choose how many photos to take
- Choose a layout or grid
- Choose a strip design
- Live link mode: each participant can adjust their camera position within the shared screen/background so they can pose cute gestures (for example heart-shaped arms)

Full wish list captured (Phase 4 complete). MVP split below; the rest goes to Should have / Later.

MVP scope (confirmed by client):
1. User accounts — users can create an account
2. Take photos — solo, or with the other person, using filters/effects
3. Duo/group live link (optional) so both people end up in one photo
4. Choose a strip design, then export/save/print the strip

Everything else (landing page, layouts/grids, template variety, live-link camera position adjustment) proposed as Later.

Additional requirement (2026-12-10): automatic deletion of photos/records older than 1 month so the database and storage do not fill up; owner can download existing data monthly before deletion. Client confirmed automatic deletion on the basis that users download/save their strip first. Assumption: the 1-month clock starts when the photo/session is created, not when it is downloaded.

## Tech Stack
Option 1 chosen by client: Next.js (React framework) + Supabase (database and file storage) + LiveKit (live video for duo/group links). Web, mobile responsive.

## Data and Entities
Main things the system stores (confirmed by client on 2026-12-10):
- User account — a person using cl1ck
- Session — one photo shoot; can be solo, duo, or group; belongs to a user
- Photo — an individual picture taken inside a session
- Strip — the finished photo strip (can be printed, or saved as PDF or JPEG); both parties get their own strip
- Live link — optional link for duo/group so another person can join; belongs to a session

Relationships:
- A user has many sessions.
- A session has many photos and produces a strip.
- A session may have zero or one live link; other people join through that link.
- Photos/records older than 1 month are deleted automatically; the owner can download data monthly beforehand.

## UI and Design Notes
- Client sent a reference image (a dashboard screenshot) and said it is a reference only. Note: the image could not be viewed by me at the time of saving (vision service unavailable), so its contents are still unknown — client to describe it.
- Found the actual reference in Figma: file "Untitled" (file key XVwkzzzXlZq7apW9sqU2Rt), frame 2:3 "Christmas Photo Booth" (1512x982), which contains a working code layer (React + Vite + Tailwind; App.tsx, index.css, package.json).
- Reference brand/look: named "Merry Moments". Cream background #f6f0e5, deep green #173f31 and #1d6048, christmas red #b3212d, gold #d4a940 and #f0ca61. Fonts: DM Sans (body) + Fraunces (display).
- Layout in reference: header with logo and a "Holiday booth open" pill; hero headline "Make it a merry memory."; Solo/Duo/Group cards with people icons; booth preview with a 4-shot strip, live camera or photo upload, flash, shot dots, and "X/4 memories captured".
- What the reference does NOT include: live link / real-time duo or group, shared-background compositing, strip export/print/PDF/JPEG, accounts or backend (photos stay on the device only).
- Client decision (2026-12-10): copy the LOOK only — theme, colour palette, and UI/UX placements. Do not copy the features.
- Client decision (2026-12-10): upload-a-photo-and-template-with-effects is LATER, not in the first version.
- Client decision (2026-12-10): accessibility needs (larger text, high contrast, screen readers) are LATER, not in the first version.
- Theme: Christmas for now, since Christmas is coming. Later the design should adapt to whatever event the client is running. Focus for this stage: a Christmas-themed photo booth.

## Constraints
- No deadline given by the client (2026-12-10).
- Hosting: Vercel (free) for the web app and Supabase (free) for the database and file storage (2026-12-10).
- LiveKit (live video for duo/group) still needs a home: LiveKit Cloud free plan, or self-hosted — not yet confirmed.
- Built by the client alone — solo developer, no team (2026-12-10).
- REQ.md in the folder is now the HOW-to-build guide and work tracker (rules A1–A11 plus a 4-phase roadmap). It activates when this interview reaches the BUILD step; BRAIN.md stays the WHAT. If REQ.md and BRAIN.md ever conflict, the client is told and BRAIN.md wins.

## Assumptions
- MVP scope was suggested by the AI and confirmed by the client on 2026-12-10.
- LiveKit and Supabase free-tier limits checked 2026-12-10; these may change. Supabase free: 500 MB database, 1 GB file storage, 5 GB egress, 2 projects, pauses after 1 week idle, no backups. LiveKit: open source (Apache 2.0), free Cloud Build plan, paid from $50/month; self-hosting free but you pay for the server.

## Decisions Log
- 2026-12-10 — START mode chosen; project is cl1ck, a link-based photo booth website. Reason: client chose START for a new project.
- 2026-12-10 — Platform: web, mobile responsive. Reason: client chose web and wants it to work on phones.
- 2026-12-10 — MVP: 3 features (take photos; optional duo/group live link; strip design plus export/print). Reason: client was unsure, so the AI proposed a default and the client confirmed it.
- 2026-12-10 — Tech stack: Option 1 (Next.js + Supabase + LiveKit). Reason: client was open to suggestions and picked option 1.
- 2026-12-10 — Users can create accounts (confirmed). Reason: client answered the open question.
- 2026-12-10 — Live video runs on LiveKit Cloud free plan (confirmed). Reason: client answered the open question.

## Current Status and Next Steps
- Phase 1 (Project Overview) complete: what it is + name (cl1ck, "1 click").
- Phase 2 (Problem, Users, Objectives) complete: LDR couples and solo users; both people in one photo; both parties get their own strip.
- Phase 3 (Platform) complete: web, mobile responsive.
- Phase 4 (Feature Wish List) complete: full list captured.
- Phase 5 (MVP Scope) complete: 3-feature MVP confirmed by client.
- Phase 6 (Tech Stack) complete: Option 1 chosen by client.
- Phase 7 (Data and Entities) complete: accounts, sessions, photos, strips, live links and their relationships recorded.
- Phase 8 (UI and Design) complete: look copied from the Figma reference only (theme, palette, placements); features not copied; upload-and-template and accessibility are Later.
- Phase 9 (Constraints) complete: no deadline; solo developer; Vercel + Supabase free hosting.
- Phase 10 (Confirmation) complete: client confirmed accounts and LiveKit Cloud free.
- Next: BUILD phase — REQ.md Part B roadmap; Phase 0 (setup) then MVP features.
