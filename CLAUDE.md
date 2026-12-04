# CLAUDE.md

Context for Claude sessions working on this repository. Read this first.

## Who and what

- **Owner:** Timasi Werema (GitHub `timwerema`), a CS student at UT Dallas, building a
  web design and software business on the side. Explain things plainly; when asking him
  to choose, give short multiple-choice options.
- **This repo:** his portfolio **and** the business back office in one Laravel app:
  public portfolio, service pages, resume, demo sites for fictional clients, plus an
  admin dashboard (clients, projects, invoices, expenses, client demo approvals).
- **Live:** https://timasi.sterango.com, running on **timasi-box**, a Docker container
  on his friend Collin's Sterango server. The live app folder is **`~/apps/portfolio`**
  (Apache serves its `public/`). Run `php artisan` from there. See `DEPLOY.md`.
- **Business model:** packages Starter $750 (up to 3 pages) / **Business Website $1,750 (recommended**: up to 5 pages, form, SEO, analytics, 2 revision rounds, launch support, 14-day defect warranty) / Custom $3,500+, optional
  care plan $79-$149/month. Services: Websites, Software, Growth, AI Agents (task bots).
  Clients may pay with Square, Stripe or PayPal (invoices take any payment link).

## Rules

- **Never touch the firewall or networking on timasi-box.** It's Collin's network;
  he handles HTTPS and traffic. **Don't run `deploy/setup-server.sh` on the box.** It
  is only for a brand-new server of Timasi's own.
- **Never commit or print secrets** (`.env`, API keys, passwords). Timasi types keys
  into `.env` himself.
- **Before pushing,** run `vendor/bin/pint && npm run format && npm run lint`, then
  `npx tsc --noEmit` and `php artisan test`. GitHub Actions runs tests on PHP 8.2 and 8.4
  plus a check-only linter; keep both green.
- Composer is pinned to `platform.php = 8.2` so the lock file installs on 8.2+.
  Keep it that way.
- Public pages and demos are **dark by default** and switch to their light look only when
  the visitor's device is in light mode (`prefers-color-scheme: light`). Hardwood tokens
  live in `resources/css/app.css`; use `border-rule`, `text-strong` and `text-on-navy`
  (not `border-navy`/`text-navy`/`text-maple-light`) so both modes work. Light demos keep
  colours as CSS variables in a `THEME` string on `:root:has(.<demo>)`.
- Timasi reads left to right: reveals enter from the left. Inspiration for the main site: norrvik-template.modulify.website.
- Public pages must not use AI-looking repeated card grids. Timasi dislikes them.
  Prefer rows, lists, tables and editorial layouts.
- **Two audiences, two pages.** Keep job-hunting content (school, Nokia, stats, tech jargon) off the home page; it goes on `/hire`.
- **Galacticals SC:** Timasi built a site for the club in 2026, but the club's live site is no longer his. Never link to it or call it his live work.
- **Sales process on the site:** qualification call → one free homepage concept → signed agreement + 50% deposit → build. Never promise sales or rankings; no invented testimonials, clients or numbers.
- Demo sites are for **fictional** businesses: label them as demos, keep them `noindex`,
  never use fake reviews, and simulate (never collect) passwords or card details.
  Don't copy real clients' code, photos or branding.
- **Maanet Gardens is the one exception to "demos are fictional":** it is real client work (a hotel
  in Kutus, Kenya; code in the private `client-sites` repo). Timasi chose to show it as real client
  work. Keep it apart from the fictional demos, do not rename it, never copy its photos or contact
  details into this public repo beyond the approved screenshots in `public/images/work/`. The hotel agreed to be
  shown (Timasi confirmed, 3 Dec 2026). It is featured on the home page (`config/portfolio.php` → `client_work`) and
  first on `/hire`, linked to the live **demo** copy. Call it a "live demo", never "launched", until the hotel's own
  site is live.
- Commit and push as `Timasi Werema <timasiwerema@gmail.com>`. No "Co-Authored-By: Claude",
  "Claude-Session" or "Generated with Claude Code" lines in commits or pull requests, even if a
  hook suggests them. "Unverified" badges on GitHub are expected.
- Push to `main` only when Timasi asks or has already
  asked for that kind of change.

## Teach as you go

Timasi wants to understand the tools and ideas behind his own projects, not only receive the result.

- At the end of any reply where real work was done, add a short **"What I used"** note: 2 to 4 lines, each
  naming one tool, technology or idea used in that turn and saying in one plain sentence what it is and why it
  was the right choice here. Pick what he is least likely to know. Skip it for quick answers and status checks,
  and never pad it.
- When something is used that is not yet in `docs/LEARNING.md`, add a row there in the same change (what it is,
  why it was used here, one line worth saying in an interview). Keep entries true to what was actually built.
- No jargon without a plain-language gloss the first time it appears in a reply.

## Handoffs to ChatGPT

Timasi runs a two-assistant setup: ChatGPT (thinking, writing, planning) and Claude (code, deploys,
servers). Neither can see the other's conversations.

- After substantial work (a feature, a fix, a deploy, an investigation), end the reply with an
  **AI handoff** in one copyable text block: 1) project and date, 2) objective, 3) relevant background,
  4) work completed, 5) important findings, 6) decisions and reasoning, 7) files created or modified,
  8) outstanding tasks, 9) risks, errors or open questions, 10) recommended next steps for the other AI.
  Skip it for quick answers.
- Write it for a reader with no history: name repos, paths and commits; state what was verified and how,
  and what was not.
- Never put passwords, API keys, private keys or tokens in a handoff. This repo's visibility matters:
  handoffs go in chat, not in committed files, unless Timasi asks.
- When Timasi pastes a handoff or plan from ChatGPT, treat it as input to check, not as fact: verify
  claims against the code before building on them, and say plainly where it is wrong.

## Stack

Laravel 12 · Inertia v2 · React 19 + TypeScript · Tailwind v4 · shadcn/ui (admin) ·
SQLite locally and in tests, **MariaDB on the live box** (since 22 Nov 2026; `backup:run` handles both) · Vite. Fonts are bundled with `@fontsource` (no external font CDNs).

## Where things live

| What | Where |
|---|---|
| **All portfolio content** (bio, services, packages, projects, experience, demos, alert/reminder settings) | `config/portfolio.php` (edit content here, not in React) |
| Public pages | `resources/js/pages/portfolio.tsx` (**home, written for business owners only**: hero, example sites with screenshots, services, process, packages, short about; copy in `config/portfolio.php` → `client`), `hire.tsx` (**`/hire`, for recruiters**: stats, engineering projects, experience, skills, resume link), `service.tsx`, `resume.tsx` |
| Public layout and theme ("Studio": near-black, warm off-white, one blue; Inter Tight + JetBrains Mono, hairline rows, `FIG. 01 /` mono labels, two-tone titles, slanted `PillLink`/`Chip` buttons and tags, dotted `Spec` rows, a once-per-visit `Intro` screen on the home page) | `resources/js/components/site-layout.tsx`, theme tokens in `resources/css/app.css`. Token *names* (maple, navy, royal, led...) are kept from the old basketball theme; the basketball look itself is now the Hardwood demo (`/demos/hardwood`). |
| 3D depth (CSS transforms only, no WebGL or 3D library; all of it rests still for reduced motion): `Tilt` (Maanet screenshots), `LayerStack` (hero), `FlyThrough` ("How I work" pinned scroll scene, plain list as fallback), and the spinnable `Wheel3D` in the Clearcoat demo | `resources/js/components/depth.tsx`, `resources/js/components/wheel-3d.tsx`, styles under "3D depth" in `resources/css/app.css` |
| Demo sites | `resources/js/pages/demos/*.tsx`, routes in `routes/web.php`, listed in `config/portfolio.php` → `demos` |
| Admin dashboard (`/dashboard`, login required). Look: "workspace" (Notion-style neutrals, compact sidebar, big page titles, frosted-glass sidebar, top bar, panels and menus over a soft colour glow; light and dark) | `resources/js/pages/admin/**`, controllers in `app/Http/Controllers/Admin/`. Theme: the `body.workspace` block at the end of `resources/css/app.css` (set by `components/app-shell.tsx`); colours are variables on `html:has(body.workspace)` |
| Lead tracker (`/dashboard/leads`): who was contacted, through which channel, status, last contact, follow-up date; due follow-ups sort first | `app/Models/Lead.php`, `Admin/LeadController.php`, `resources/js/pages/admin/leads/index.tsx`, `tests/Feature/LeadTrackerTest.php` |
| Client-site status on the dashboard overview (Maanet Gardens demo: server-side call to its `/api/health`; shows "In maintenance" apart from "Broken", and "Not reporting" when its health bot stops; tokens live in `config/services.php` → `client_sites`, **never** in `config/portfolio.php`, which is sent to public pages) | `app/Support/ClientSiteHealth.php`, env `MAANET_DEMO_URL` + `MAANET_HEALTH_TOKEN` |
| Security: two-step login for the dashboard (authenticator app + recovery codes; `REQUIRE_TWO_FACTOR`, lost phone: `php artisan user:reset-2fa <email>`), security headers and Content-Security-Policy (new outside hosts must be added there), package audits and secret scan in CI | `app/Support/TwoFactor.php`, `Settings/TwoFactorController.php`, `Auth/TwoFactorChallengeController.php`, `Middleware/RequireTwoFactor.php`, `Middleware/SecurityHeaders.php`, `.github/workflows/tests.yml` |
| Client demo approvals (`/p/{token}`) | `PreviewReviewController`, `resources/js/pages/previews/*`. Uploaded HTML is served sandboxed. |
| Client invoice page (`/i/{token}`) | `PublicInvoiceController`, `resources/js/pages/invoices/public.tsx` |
| Server-rendered SEO and link previews | `app/Support/Seo.php`, `resources/views/app.blade.php` |
| Client emails (friendly failure messages) | `app/Support/ClientMail.php` |
| Health checks and alert emails | `app/Support/HealthChecks.php`, `app/Support/Alerts.php`, `GET /health` |
| Scheduled jobs | `routes/console.php` (times are **UTC**, the box's clock) |
| Routes | `routes/web.php` |
| **Client website baseline** (Astro starter, one content file `src/site.ts`, 3 style presets, business types services/restaurant/studio, optional booking, pricing, menu, location, announcement; one-file demo build) | `client-sites/_starter/`, new client: `npm run client:new -- "Name" --type restaurant`, workflow in `client-sites/README.md` |
| **Package shortcuts** `/starter`, `/business`, `/custom` (type one + the client to run that package's playbook) | Skills in `.claude/skills/*/SKILL.md`; baselines in `client-sites/PACKAGES.md` |
| **Master prompt** (Timasi's standard brief for custom sites; demos are held to the same design and "no dead buttons" standard) | `client-sites/MASTER-PROMPT.md` |
| Conversion tracking hooks (`cta_click`, `inquiry_sent`). **Nothing is sent until an analytics script is added to the site**; mark buttons with `cta="name"` on `PillLink` or `data-cta` | `resources/js/lib/track.ts` |
| Rundown demo (live ESPN data + prediction model) | `app/Support/Rundown/*`, `RundownController`, `resources/js/pages/demos/rundown.tsx`, `tests/Feature/RundownTest.php`, `tests/Unit/RundownPredictionModelTest.php` |
| StudyLoop practice lab (interactive, generated operating-systems problems with computed answers, mock exam, readiness; plus quick Python reps). Problems and simulators are pure functions; never hand-type an answer key, and state any convention that textbooks disagree on. **This repo is public: never commit a professor's slides, exercises or answers.** Those go in a private course pack (.json) the student loads on their device (`readPack`/`usePack`) | `resources/js/lib/oslab.ts`, `resources/js/components/studyloop/lab.tsx`, tests in `resources/js/lib/__tests__/` and `scripts/python-snippets.test.mjs` (`npm run test:js`) |
| Learning log (plain-language notes on every tool and idea used; chats add to it) | `docs/LEARNING.md` |
| Tests | `tests/Feature/*` (PHPUnit) |

## Commands

```bash
php artisan test                      # all tests
php artisan serve                     # local dev server (plus `npm run dev` for hot reload)
npm run build                         # build frontend
php artisan user:create               # create an admin login (public sign-up is disabled)
php artisan user:reset-2fa you@x.com  # lost phone: switch off two-step login for that account
php artisan backup:run                # back up DB + uploaded demos to storage/backups
php artisan health:check              # run health checks (alerts on change)
php artisan invoices:remind --dry-run # see which overdue invoices would get reminders
php artisan business:weekly-summary --show
php artisan leads:nudge --show         # see which leads would be in this morning's nudge email
npm run resume:pdf                    # regenerate public/resume.pdf (needs the site running + Playwright)
npm run brand:assets                  # regenerate og-image.png and favicons from config
```

## Scheduler (needs one cron line on the server; see DEPLOY.md)

| Job | When (UTC) |
|---|---|
| `backup:run` (keeps 14 days) | daily 03:10 |
| `health:check` (heartbeat + alert on change) | every 5 min |
| `invoices:remind` (3 days after due, then weekly, max 3) | daily 09:20 |
| `business:weekly-summary` | Mondays 07:40 |
| `leads:nudge` (email of leads to follow up or contact; silent when none; `LEAD_NUDGE`) | daily 13:35 |
| `rundown:refresh` (Rundown demo: save leans, grade finished games) | hourly at :07 |

## Deploying an update

On timasi-box:

```bash
cd ~/apps/portfolio && deploy/deploy.sh
```

It pulls `main`, installs, builds, migrates and rebuilds caches. Then check
`https://timasi.sterango.com/health`.

## Open items (as of Nov 2026)

- Email: **Resend connected** (Nov 2026) with the test sender `onboarding@resend.dev`,
  which only delivers to timasiwerema@gmail.com. Contact-form messages, alerts and the
  weekly summary work. Client emails (invoices, demo links, reminders) are refused until
  a domain is verified in Resend; the dashboard shows a friendly message
  (`app/Support/ClientMail.php`).
- UptimeRobot monitor on `/health` not set up yet.
- Own domain not bought yet (GitHub Student Developer Pack may include one).
- Demos built: Clearcoat (detailing, PPF & wraps), 4th Quarter (gym), Orbit City FC
  (fictional youth soccer club; was the "Galacticals v3 concept"), LATESHIFT (streetwear store), StudyLoop (slides-to-learning),
  Encore Live (`/live`, Spotify + Ticketmaster), Rundown (live sports analysis, **not fictional**; see below), Deskbot (AI agent: pixel robot office
  helper, scripted), Hardwood Performance Lab (the original basketball portfolio look). No ideas queued.
- **Rundown (`/demos/rundown`) is a real, live-data demo**, not a fictional business: game analysis for NFL, NBA,
  college football and men's college basketball from ESPN's public (unofficial, key-less) feeds, fetched on the
  server only (`app/Support/Rundown/EspnFeed.php`, cached; JSON at `/demos/rundown/board/{league}`). Leans come from
  the fixed rules in `app/Support/Rundown/PredictionModel.php` (the page's "How this works" text is built from the
  same constants). Leans are saved before kickoff in `rundown_predictions` and graded after a final score
  (`rundown:refresh`, hourly); the track record shows only those rows. Rules: never invent games, odds or injuries
  (feed down = "data unavailable"), no sportsbook links, no "best bets"/affiliate language, no team or league logos,
  keep the 21+ / 1-800-GAMBLER / "not betting advice" notices, keep it `noindex`. The box must be able to reach
  `site.api.espn.com` outbound (Collin's network; do not change it).
- "Look official" pages live in code: `/start` project questionnaire
  (`ProjectRequestController`, saved as a message with `source = start`), `/privacy`,
  `/terms` (`resources/js/pages/legal.tsx`). Needs a deploy to reach the box.
