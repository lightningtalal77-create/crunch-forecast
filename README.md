# Crunch Forecast

[Live demo](https://crunch-forecast.vercel.app/) · [Devpost](https://devpost.com/software/crunch-forecast)

A weather forecast for your workload. It shows students their overloaded weeks before they hit, moves the work into calmer days, and helps them ask for more time when no plan can fit.

## The problem

Planners show work on the day it's due, but nobody studies for an exam on the day of the exam. The work happens in the days before, so three deadlines in one week look fine on a calendar until it's too late.

## What it does

1. **Reads your deadlines** from a pasted syllabus, a PDF, a calendar export (.ics) or by hand. You check everything before it's added.
2. **Forecasts the pressure** by spreading each task's work over the days before it's due and comparing that with your free time.
3. **Clears the storm** by moving the same hours into calmer days, around your rest day and your stop time.
4. **Asks for help** when a storm truly can't fit. It finds the smallest extension that helps and drafts the message.
5. **Rewards starting early and resting.** A rest day earns as much as two early study hours. Studying past your daily limit earns nothing, and there are no streaks to break.

6. **Helps you cool down.** Three of six animals can't sleep each session, and each one has its own small game: balancing mandarins, matching flowers, gathering fireflies, leading ducklings, brushing out leaves or joining stars. There's no timer and no way to lose. Finishing pays sunbeams once a day and leaves a keepsake.

## How the plan works

- **Water filling:** tasks are placed earliest deadline first, half an hour at a time, on the day with the lowest pressure.
- **Augmenting paths:** a second pass, borrowed from max-flow algorithms, moves overloaded work along chains of days until no move helps. What's left is the true minimum overload. A test checks this against an independent formula on 300 random semesters.

The AI reads text. It never makes the schedule, so the plan is predictable and testable.

## Run it

```
npm install
npm run dev
npm test
```

The app works without an API key, using a built-in syllabus reader. To turn on Claude, copy `.env.example` to `.env` and add `ANTHROPIC_API_KEY`.

## Deploy

Import the repository in Vercel and add `ANTHROPIC_API_KEY` as an environment variable. `vercel.json` sets the security headers.

## Privacy and security

- No accounts. Deadlines and progress stay in the browser.
- Syllabus text and worries are sent to Claude through the app's own server, which doesn't store them. Calendar files and pre-exam writing never leave the browser.
- The API key stays on the server. Requests are limited by origin, size and rate. The rate limit is per server instance, so set a spend limit in the Claude Console too.
- Pasted text is treated as data, not instructions, and AI output is validated before use.
- Messages that suggest a crisis are caught in the browser and answered with support, not a study plan. This is simple phrase matching and won't catch everything.

## Research

| Feature | Source |
|---|---|
| Spreading study out | [Cepeda et al., 2006](https://doi.org/10.1037/0033-2909.132.3.354) |
| If-then plans | [Gollwitzer & Sheeran, 2006](https://doi.org/10.1016/S0065-2601(06)38002-1) |
| Cyclic sighing | [Balban et al., 2023](https://doi.org/10.1016/j.xcrm.2022.100895) |
| Turning worries into plans | [Masicampo & Baumeister, 2011](https://doi.org/10.1037/a0024192) |
| 40-second green breaks | [Lee et al., 2015](https://doi.org/10.1016/j.jenvp.2015.04.003) |
| Forgiving a missed session | [Wohl et al., 2010](https://doi.org/10.1016/j.paid.2010.01.029) |
| Cool-down animals (study used real ones; pictures helped less) | [Pendry & Vandagriff, 2019](https://doi.org/10.1177/2332858419852592) |
| Pre-exam writing (mixed evidence) | [Ramirez & Beilock, 2011](https://doi.org/10.1126/science.1199427); no benefit found by [Myers et al., 2021](https://doi.org/10.1186/s41235-021-00309-x) |

These studies support the techniques. Crunch Forecast itself hasn't been tested in a study.

## Music

The Music button plays Erik Satie's *Gymnopédie No. 1*, performed by Robin Alciatore for [Musopen](https://musopen.org). The performer [released the recording into the public domain](https://en.wikipedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg). It never starts by itself. During a cool-down it gets softer as each animal falls asleep, and music started there fades out when you leave.

## Built with

React, TypeScript, Vite, Zod, PDF.js, the Anthropic SDK (Claude Opus 5.5), Vitest, Bricolage Grotesque and Atkinson Hyperlegible.
