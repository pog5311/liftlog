# Lift Log — notes for Claude Code

A personal gym, food and body tracker for one user (Alex: 30, male, about 183 cm, about 92 kg). The goal is fat loss plus muscle gain: 3 full-body gym sessions a week alternating Workout A/B, 1–2 easy runs, about 2,300 kcal and 170 g protein a day.

## Stack

- Plain static site, no build step: `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `icons/`.
- Hosted on GitHub Pages from the public `liftlog` repo.
- Installable PWA. `sw.js` caches the app shell network-first and never caches `api.github.com`. **Bump `VERSION` in `sw.js` whenever any file changes.**
- Fonts come from Google Fonts (Barlow Condensed for headings, Inter for body text). Theme follows the system light/dark setting via `light-dark()` CSS variables.

## Data

- Everything lives in one object `D = { v, sessions, food, weight, runs, foods, settings, del }`, kept in localStorage (`liftlog_data`).
- Sync: `data.json` in a separate **private** repo via the GitHub Contents API (GET plus PUT with `sha`), using a fine-grained token stored only in localStorage (`liftlog_gh`). Never commit a token, never log it, never put it in `data.json`.
- Merge: every record has `u` (updated-at timestamp); the newer record wins per key. Deletions become tombstones in `del['col/id']`, purged after 120 days. On a 409/422 conflict the app retries up to 3 times.
- `data.json` is written as compact JSON. Files over 1 MB come back from the Contents API without content, so `sync` then fetches the raw file (`application/vnd.github.raw+json`, works up to 100 MB) and keeps the `sha` from the first GET.
- `sw.js` is cache-first with a background refresh, so the app opens instantly on weak signal. Releases still reach phones because a new `VERSION` installs a fresh cache.
- Keys: `sessions[date-startBase36]`, `food[YYYY-MM-DD]` = `{items:[{id,m,n,k,p,c,f,q}], water}`, `weight[YYYY-MM-DD]` = `{kg, waist?}`, `runs[id]`, `foods[id]` (saved custom foods), `recipes[id]` (custom prep recipes `{n, p, c, x:[[ingId, g]]}`), `ingr[id]` (custom ingredients, per 100 g), `prep[mondayDate]` (`{days, l, d, got}`: lunch and dinner recipe ids, shopping ticks), `settings` (kcal, p, c, f, water, days, rest, prepK, prepP).
- Meal prep (Food tab → Prep / Shop): `ING` and `RECIPES` are built-ins. `fit()` solves the grams of a recipe's protein and carb source so each box hits `boxTarget()` = (daily target − breakfast/snack budget) ÷ 2. Extras stay fixed.
- Keep existing keys and shapes backward compatible: real data already exists.

## Code map (`app.js`, one block scope)

- `EX`: exercise library (name, muscle group, weight step, alternatives, how-to text). `PROGRAM`: Workout A/B as `[id, sets, low, high]`.
- `BUILTIN_FOODS`: quick-add foods.
- Store: `put`, `remove`, `merge`, `normalize`. Sync: `sync`, `queueSync`, `setSync`.
- Active workout state `A` lives in localStorage `liftlog_active` and is saved as a session only when finished. Related: `startWorkout`, `exCard`, `finishSummary`, `suggest` (double progression), `bestE1` (Epley estimated 1-rep max, used for PRs), rest timer, wake lock.
- Views: `R.home`, `R.workout` (`renderWorkout`), `R.food`, `R.progress` (tabs: body, lifts, runs, calendar; charts are hand-drawn SVG via `drawChart`), `R.more` (plan, targets, sync, my foods, guide, backup).
- Routing works on the hash: `#home`, `#workout`, `#food`, `#progress`, `#more`. Bottom sheet: `openSheet` / `closeSheet`.

## Conventions

- Mobile-first. Tap targets 44px or larger, inputs 16px font. Use British English in UI copy. Don't use the words "front line" or "frontline".
- Escape any user or remote text with `esc()` before it goes into HTML.
- Run `node --check app.js` after edits; test in a 390px-wide viewport.
