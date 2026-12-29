# Maallem

A job platform for construction. Workers find jobs that fit their trade and certificates. Companies post jobs, compare applicants, chat and make offers. *Maallem* (معلم) means master craftsman.

**Live demo:** https://hichameh.github.io/maallem/ (press "Sign in", then enter as a worker or as a company)

![Home page](public/preview.jpg)

This is a portfolio project. All people and companies are invented.

## What it does

**For workers**
- Profile with trade, experience, travel distance, and certificates with end dates
- Search by word, trade, country, distance, pay, contract and housing
- A match score for every job, with the reason for each point
- One page per application: steps, chat, and the offer to accept or decline

**For companies**
- Post, edit, pause and close jobs, with a live preview
- Applicants on a board, best match first, moved by dragging or from a menu
- Offers with pay and first day. The job closes by itself when all places are taken
- Search for workers and invite them

Everything works in English, French and Arabic (right to left), on phones, and with a keyboard.

## Details worth a look

- **Fair score** (`src/core/match.ts`). It uses only trade, certificates, distance, experience and start date. A certificate that ends before the first day does not count.
- **Clear rules** (`MOVES` in `src/core/catalog.ts`). One table says who may move an application to which step. A test tries every combination.
- **Privacy.** Phone and email are shared only from the interview step. Workers can hide their profile, download their data and delete their account.
- **Security.** Hashed passwords (PBKDF2, 600,000 rounds), hashed session tokens in an HttpOnly cookie, limits on login attempts, an origin check, a content security policy, and the same "not found" answer for things that are missing and things that belong to someone else.
- **One back end, two homes.** `src/core/api.ts` does not know about HTTP or files. On a server it runs behind Express with `node:sqlite`. In the demo the same code runs in the browser on SQLite compiled to WebAssembly.

## Run it

```bash
npm install
npm run build
npm start          # http://localhost:3000, with sample data
```

Sample logins: `yassine@example.com` (worker) and `claire@example.com` (company), password `maallem-demo`.

| Command | What it does |
| --- | --- |
| `npm run dev` + `npm run dev:api` | Development, with reload |
| `npm run dev -- --mode demo` | The browser-only demo |
| `npm test` | API, permission and score tests |

Settings: `PORT`, `DATABASE` (file path), `SAMPLE=no` (start empty), `NODE_ENV=production` (secure cookies, needs HTTPS). Node 22.13 or newer.

## Not included

- No emails are sent, so there is no email confirmation or password reset yet
- Certificates are typed in by the worker and not checked
- Distances are straight lines between city centres

## Built with

TypeScript, React, Express, SQLite, Zod, Vite and Vitest. Built with help from Claude.

MIT licence.
