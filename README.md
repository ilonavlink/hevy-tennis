# 🎾 Court & Gym for Hevy

A web app for tennis players who also train in the gym with [Hevy](https://www.hevyapp.com). It logs tennis to Hevy, shows tennis and gym load together, and creates gym routines that get lighter before a match.

**Try it:** https://hevy-tennis.vercel.app. It works with a free Hevy account, on a phone or a computer.

Built for [Hevy Labs](https://www.hevyapp.com/labs/). This is an independent project, not an official Hevy app.

| Your week | Log a match | Routines |
|---|---|---|
| ![Tennis and gym load for the last 7 days, and a plan for the next 7](docs/screenshots/1-week.png) | ![Form with session type, effort and score by set](docs/screenshots/2-log-match.png) | ![Full gym routine with exercises taken from past workouts](docs/screenshots/3-routines.png) |

*Screenshots use sample data.*

## What it does

**Logs tennis to Hevy.** Match, practice, lesson or serves, with the score by set, effort, aces, double faults, notes and up to three photos. Tennis logged directly in Hevy is picked up too.

**Shows one load for both sports.** Load is minutes × effort. The app compares the last 7 days with the 4-week average, then plans the next 7 days around your matches and usual tennis days. Every tip has a "why?".

**Creates two gym routines in Hevy.** Tennis decides the movements, and your Hevy history decides the exercises: if you already do one that fits, it's used, with your last weight. When a match is within 48 hours, the full routine drops jumps and split squats, and gets them back afterwards.

## How it uses the Hevy API

| Hevy data | Read | Write |
|---|---|---|
| Workouts | Find tennis, add up load, learn which exercises you do | Save a tennis session and its photos |
| Exercise templates | Match exercises and muscle groups | Add a "Tennis" exercise if there isn't one |
| Routines and folders | Avoid duplicates, notice your edits | Create two routines in their own folder, and update the full one around matches |
| Webhook `workout.created` | Check whether the routine needs updating | |

- Login is Hevy OAuth. The app never sees a password or an API key.
- It never edits workouts you already have, and never deletes anything in Hevy.
- If you add, remove or reorder exercises in the full routine, the app stops updating it.
- It stores encrypted tokens, your matches and session types, the routine details needed to restore it, and a short record of each webhook. It doesn't copy your workout history. **Disconnect** deletes all of it, and so does disconnecting in Hevy, at the next scheduled check. See the [privacy page](https://hevy-tennis.vercel.app/privacy).

## Where the rules come from

The routines page explains each choice and links to the studies behind it. The studies support the ideas (jumps, strength, the back of the shoulder, lighter days before a match), not this exact list of exercises. The load ratio only compares weeks and doesn't predict injuries. This is general training guidance, not medical advice.

## Known limits

- Sessions saved through the app are on your Hevy profile, but may not appear in Hevy's Home feed.
- Hevy's free plan has room for 4 routines, so the app shows how many are in use before it creates any.
- The routine is checked every 6 hours, and also when you open the app, change a match or save a workout.

## Run it locally

You need Node.js 24, a Postgres database (we use [Neon](https://neon.tech)) and an app from the [Hevy developer site](https://developers.hevy.com).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run db:migrate
npm run dev
```

In your Hevy app settings, add `http://localhost:3000/api/auth/callback` as a redirect URI. It needs access to workouts, routines and exercises.

```bash
npm test
npm run lint
npm run build
```

## Code map

Next.js, TypeScript, Tailwind and Postgres, hosted on Vercel.

| Path | What's there |
|---|---|
| `src/lib/hevy.ts` | Hevy API client |
| `src/lib/load.ts`, `src/lib/advice.ts` | Load, the 7-day plan and tips |
| `src/lib/program.ts` | What's in the routines, how exercises are chosen, when they get lighter |
| `src/lib/routines.ts` | Creating routines in Hevy and keeping them up to date |
| `src/lib/tennis-format.ts` | How a tennis session is written to, and read from, a workout |
| `src/app/api` | Login, webhook and the scheduled check |
| `db/schema.sql` | Database tables |

The rules in `src/lib` are plain functions with unit tests next to them.
