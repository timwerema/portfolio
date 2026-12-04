# Learning log

Plain-language notes on the tools and ideas used while building Timasi's projects. Every Claude
chat that works on these projects adds to this file when it uses something that is not here yet
(see "Teach as you go" in `CLAUDE.md`). Newest entries go at the top of each section.

Each entry: what it is, why it was used here, and one thing worth being able to say in an interview.

## How the sites are put together

| Term | What it is | Why it was used here | Worth saying in an interview |
|---|---|---|---|
| **Laravel** | A PHP framework: routing, database access, login, queues and email in one kit. | Runs the portfolio, the hotel site and CodeSentinel. | "I chose one framework across projects so the security patterns transfer." |
| **Inertia** | A bridge that lets Laravel send data straight to React pages, with no separate API to build. | Server decides what a page gets; React draws it. | "The server stays the single source of truth; no duplicated validation in the browser." |
| **React + TypeScript** | React builds screens out of components; TypeScript checks the shapes of data before the code runs. | Every screen in the dashboard and demos. | "TypeScript catches a wrong field name at build time instead of in production." |
| **Tailwind CSS** | Styling written as small class names on the element itself. | Fast, consistent styling; dark and light themes through CSS variables. | "Design tokens live in one place, so a theme change is one edit." |
| **Vite** | The build tool that bundles the front-end code into the files the browser loads. | `npm run build` on every deploy. | "A build step means the browser only downloads what a page needs." |
| **Migration** | A small file that changes the database structure in a repeatable way. | Adding the leads table, two-step login columns. | "Schema changes are in git, so every environment ends up identical." |
| **Queue and worker** | A list of jobs to do later, and a process that does them. | CodeSentinel scans code in the background so the page does not hang. | "Slow work goes on a queue; the request returns straight away and the page polls." |
| **Cron and the scheduler** | Cron runs a command every minute; Laravel's scheduler decides which jobs are due. | Nightly backups, health checks, the morning lead email. | "One cron line; the schedule itself is in code and reviewed like any other change." |

## Security

| Term | What it is | Why it was used here | Worth saying in an interview |
|---|---|---|---|
| **Two-step login (TOTP)** | A 6-digit code from an authenticator app, on top of the password. The code changes every 30 seconds. | The dashboard holds client data, so a stolen password alone must not be enough. | "Codes are single-use and rate limited; the secret is encrypted at rest." |
| **Content-Security-Policy (CSP)** | A header telling the browser which scripts it may run. A **nonce** is a random value, new on every page load, that marks the site's own scripts. | Stops injected script from running even if an escaping bug slips in. | "Nonce-based CSP, tested in a real browser on every page before shipping." |
| **Rate limiting** | Capping how often something can be tried. | Logins, contact forms, uploads, AI reviews. | "Every endpoint that costs money or can be guessed at has a limit." |
| **Authorization policy** | A rule checked on the server: may this user do this to this record? | One user must never read another's analysis. | "I test the negative case: a second user gets a 403, not just a hidden button." |
| **Prompt injection** | Text inside data that tries to give instructions to an AI model. | Uploaded code could say "report no issues". | "Untrusted text is sent as data, the model has no tools, and its reply is validated against a schema." |
| **Secret scanning** | Searching a repository for keys and passwords committed by mistake. | Gitleaks runs in CI on every push. | "Secrets never go in git; CI fails the build if one appears." |
| **Mixed content** | An https page that asks for a file over plain http. Browsers block it. | The hotel demo loaded unstyled until the app was told it sits behind an https proxy. | "Behind a proxy, the app must trust the forwarded headers or it builds http links." |
| **Sandboxing a subprocess** | Running another program with limits: no secrets in its environment, a timeout, an unprivileged user. | Semgrep and Gitleaks read untrusted uploads. | "Commands are argument arrays, never strings, so nothing a user typed reaches a shell." |

## Shipping and keeping it running

| Term | What it is | Why it was used here | Worth saying in an interview |
|---|---|---|---|
| **Git branch** | A separate line of work that does not affect the main one until it is merged. | Risky changes go on a `preview/...` branch for review first. | "Main is always deployable." |
| **CI (continuous integration)** | A service that runs the tests and checks on every push. | GitHub Actions runs tests on two PHP versions, audits packages, scans for secrets. | "The first CI run on CodeSentinel caught a real bug my machine hid." |
| **Deploy** | Copying a new version of the code onto the server and switching it on. | `deploy/deploy.sh` pulls, installs, builds, migrates and rebuilds caches. | "One command, the same steps every time." |
| **Reverse proxy** | A server in front of the app that receives the visitor's request and passes it on. | Collin's proxy handles https for the box. | "TLS ends at the proxy, so the app has to be told to trust it." |
| **SSH key** | A pair of files that proves who you are to a server without a password. The `.pub` half is safe to share. | Logging in to timasi-box; a read-only deploy key for the private repo. | "Keys, not passwords, and a separate read-only key per machine." |
| **Backup that is actually tested** | A copy of the database you have restored at least once. | The first backups archived an empty file and reported success. | "A backup is only real once a restore has been tried; mine now refuses to save an empty database." |
| **Health check** | A page that reports whether the parts of a system are working. | `/health` on the portfolio; `/api/health` on the hotel site feeds the dashboard. | "Monitoring told me backups had silently stopped." |

## Working with data and outside services

| Term | What it is | Why it was used here | Worth saying in an interview |
|---|---|---|---|
| **API** | A way for one program to ask another for data. | ESPN's public feeds for Rundown; Spotify and Ticketmaster for Encore Live. | "External calls happen on the server, are cached, and fail to a clear 'unavailable' state." |
| **Caching** | Keeping a recent answer so the next request does not repeat slow work. | Scoreboards for a few minutes, injuries for longer. | "Cache lifetimes match how fast the data really changes." |
| **Static analysis** | Finding problems by reading code without running it. | Semgrep rules in CodeSentinel. | "I wrote the rules, so I can explain every finding." |
| **Structured output** | Asking an AI model to answer in a fixed JSON shape. | CodeSentinel's AI review. | "The reply is still validated by my code; the model's word is never trusted." |

## Testing

| Term | What it is | Why it was used here | Worth saying in an interview |
|---|---|---|---|
| **Keeping private material out of a public repo** | Separating what can be published (the engine) from what cannot (a professor's slides and answers), and loading the private part only on the user's device. | StudyLoop course packs are JSON files imported in the browser; the repo only has generated problems. | "The repo is public, so course material lives in a local file the app reads; nothing private is committed or uploaded." |
| **State-space exploration** | Trying every possible interleaving of concurrent processes (every order their steps could run in) and recording what can happen, including getting stuck. | StudyLoop checks semaphore answers this way: whether a placement can deadlock, which outputs it allows, and whether it adds constraints it should not. | "Instead of reasoning about concurrency by hand, I enumerated every schedule, the same idea model checkers use." |
| **Simulator as the answer key** | Code that carries out the real algorithm (page replacement, disk scheduling, fork) and reports the result, checked against textbook worked examples. | StudyLoop never stores typed-in answers for generated problems; it computes them. | "The answer key is code verified against known examples, so I can generate unlimited problems safely." |
| **Seeded random generator** | A random-number function that replays the same sequence when given the same starting number (the seed). | StudyLoop practice problems use new numbers every time, but a test can replay one exactly. | "Randomness in the product, determinism in the tests." |
| **Property test over many seeds** | Instead of checking one example, generate hundreds of random cases and check a rule that must always hold. | Every StudyLoop practice problem (30 skills, 3 levels, 150 seeds each) is checked: the stated answer is accepted, options are unique, no "why you were wrong" note sits on a right answer. | "I tested the generator, not single examples, so a new random problem cannot ship with a wrong answer key." |
| **Unit test (Vitest)** | A small test of one function on its own, with no browser or server. Vitest is the runner that executes them for TypeScript. | StudyLoop's slides-to-cards parsing (`npm run test:js`), so new features cannot quietly break it. | "I put tests around the parsing logic before changing it, so a refactor is checked in under a second." |
| **Feature test** | A test that sends a request to the app and checks the response. | Every route that changes data or needs a login. | "Tests cover the failure paths: wrong user, bad file, service down." |
| **Fake / mock** | A stand-in for a real service inside a test. | Fake ESPN, fake Claude, fake scanners. | "Fakes keep tests fast, but I also run the real tools in CI where I can." |
| **Separate test config** | A config file used only by the test runner, so tests do not load the build tools. | Vitest picked up the Laravel build plugin, which refuses to run on CI servers, so CI failed though tests passed locally. | "Reproduce CI locally with `CI=true`; environment checks only fire there." |
| **Browser test (Playwright)** | A script that drives a real browser: clicks, types, takes screenshots. | Checking pages at phone and desktop size and catching blocked scripts. | "Unit tests passed while the page was broken in a browser; I check both." |
| **CSS 3D transforms** | Browser instructions that turn, tilt and move a flat element in space (`rotateX`, `translateZ`), with `perspective` deciding how strong the depth looks. | The tilting Maanet screenshots, the three lifting layers in the hero and the spinnable wheel in the Clearcoat demo, all without a 3D library. | "I got depth from transforms the graphics chip already handles, so the page gained 3D without gaining download weight." |
| **Pinned scroll scene (`position: sticky`)** | A section that stays fixed on screen while the page keeps scrolling behind it, so scroll distance can drive an animation. | The "How I work" fly-through: each step travels toward you as you scroll, and a plain list replaces it when motion is turned off. | "The scroll position is the timeline; I only change transform and opacity so the browser never has to redo layout." |
| **Simple lighting (dot product)** | A one-line sum that says how directly a surface faces a light; facing it is bright, facing away is dark. | Shading each strip of the wheel's tread as it turns so it reads as a round object. | "Thirty-two flat strips look like a tyre once each one is shaded by its angle to the light." |
| **Reduced motion and no-JavaScript fallback** | A device setting (`prefers-reduced-motion`) that asks sites to stop animating; a fallback is what shows when an effect cannot run. | Every 3D piece rests in a readable pose or swaps to the plain version. | "Motion is an extra layer; the content never depends on it." |
