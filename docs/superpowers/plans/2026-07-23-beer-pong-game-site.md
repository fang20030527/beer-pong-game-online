# Beer Pong Game Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a production-ready English static website that immediately embeds the verified Beer Pong WebGL game and supports search discovery, related-game merchandising, accessibility, and future AdSense integration.

**Architecture:** Serve semantic static HTML with shared CSS and small native ES modules. Keep iframe state management and recommended-game data in separately testable modules; progressive enhancement leaves content and the game usable when JavaScript is unavailable.

**Tech Stack:** HTML5, CSS3, native JavaScript ES modules, Node.js built-in test runner, Python static server for local browser verification.

## Global Constraints

- The website and all SEO content are English.
- The game loads directly with no “Play Now” interstitial.
- Use the verified iframe source `https://html-classic.itch.zone/html/1067484/Beer%20Pong%20WebGL/index.html?v=1782672279`.
- Use a dark basement-arcade design with orange-red interaction color and restrained beer-gold accents.
- Include six visually complete related-game cards with non-navigating “Coming soon” behavior.
- Reserve a stable responsive advertisement area without live AdSense credentials.
- Keep the homepage guide between 600 and 700 English words.
- Provide working About, Contact, Privacy Policy, and Terms pages.
- Do not add a canonical URL until a production domain is known.
- Do not add third-party runtime dependencies.

---

## File Structure

- `index.html` — homepage semantics, iframe, visible SEO copy, metadata, and structured data.
- `about.html` — project purpose and game-source attribution.
- `contact.html` — truthful inquiry guidance without an invented address.
- `privacy.html` — initial privacy disclosure for the static page and embedded third-party game.
- `terms.html` — site-use terms and third-party-game disclaimer.
- `scripts/generate-support-pages.mjs` — deterministic build-time generator for the four shared supporting-page shells.
- `assets/css/site.css` — shared visual system, responsive rules, motion, and accessibility states.
- `assets/js/games.js` — immutable related-game catalog and lookup helper.
- `assets/js/game-shell.js` — iframe timeout, load recovery, and fullscreen controller.
- `assets/js/site.js` — DOM initialization, mobile navigation, game-card rendering, and status notices.
- `assets/favicon.svg` — original cup-and-ball favicon.
- `assets/social-preview.svg` — original share-card artwork.
- `robots.txt` — crawler access policy. Add sitemap and canonical URLs only after the production domain is known.
- `package.json` — test command and project metadata.
- `tests/content.test.mjs` — static semantic, metadata, word-count, and link checks.
- `tests/games.test.mjs` — catalog integrity and immutability tests.
- `tests/game-shell.test.mjs` — controller behavior with fake elements, clock, and fullscreen API.

---

### Task 1: Establish the Static Contract and Test Harness

**Files:**
- Create: `package.json`
- Create: `tests/content.test.mjs`
- Create: `index.html`

**Interfaces:**
- Consumes: The approved information architecture and verified itch.io iframe URL.
- Produces: `npm test`; homepage anchors `play`, `how-to-play`, `more-games`, and `about`; shared page paths used by later tasks.

- [ ] **Step 1: Write the failing static-content test**

Create `tests/content.test.mjs`:

```js
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("homepage exposes the required playable-first structure", async () => {
  const html = await read("index.html");
  const orderedMarkers = [
    'id="play"',
    "<h1",
    'class="ad-slot"',
    'id="more-games"',
    'id="how-to-play"',
    "<footer",
  ];
  let cursor = -1;
  for (const marker of orderedMarkers) {
    const next = html.indexOf(marker);
    assert.ok(next > cursor, `${marker} must appear in page order`);
    cursor = next;
  }
  assert.match(html, /<iframe[^>]+title="Beer Pong WebGL game"/s);
  assert.match(
    html,
    /https:\/\/html-classic\.itch\.zone\/html\/1067484\/Beer%20Pong%20WebGL\/index\.html\?v=1782672279/,
  );
  assert.doesNotMatch(html, />\s*PLAY NOW\s*</i);
});

test("homepage links to every supporting page", async () => {
  const html = await read("index.html");
  for (const path of ["about.html", "contact.html", "privacy.html", "terms.html"]) {
    assert.match(html, new RegExp(`href="${path}"`));
  }
});
```

- [ ] **Step 2: Add the Node test command and verify failure**

Create `package.json`:

```json
{
  "name": "beer-pong-game-online",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  }
}
```

Run: `npm test`

Expected: FAIL because `index.html` does not exist.

- [ ] **Step 3: Create the semantic homepage shell**

Create `index.html` with:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Beer Pong Game Online — Play Free in Your Browser</title>
  <meta name="description" content="Play Beer Pong online for free, learn the controls, improve your aim, and explore popular Beer Pong rules and variations.">
  <meta name="theme-color" content="#0a0908">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Beer Pong Game Online">
  <meta property="og:description" content="Aim, throw, and clear every cup in this free browser Beer Pong game.">
  <meta property="og:image" content="assets/social-preview.svg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/site.css">
  <script type="module" src="assets/js/site.js"></script>
</head>
<body>
  <a class="skip-link" href="#play">Skip to game</a>
  <header class="site-header">
    <a class="wordmark" href="index.html" aria-label="Beer Pong home">BEER//PONG</a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
    <nav id="site-nav" aria-label="Primary">
      <a href="#play">Play</a>
      <a href="#how-to-play">How to play</a>
      <a href="#more-games">More games</a>
      <a href="about.html">About</a>
    </nav>
  </header>
  <main>
    <section class="game-section" id="play" aria-labelledby="game-title">
      <div class="game-status"><span data-game-status>Loading WebGL game…</span><button data-fullscreen type="button">Fullscreen</button></div>
      <div class="game-shell" data-game-shell>
        <iframe
          data-game-frame
          title="Beer Pong WebGL game"
          src="https://html-classic.itch.zone/html/1067484/Beer%20Pong%20WebGL/index.html?v=1782672279"
          allow="autoplay; fullscreen *; gamepad; gyroscope; accelerometer"
          allowfullscreen
          scrolling="no"></iframe>
        <p class="game-fallback" data-game-fallback hidden>Game taking too long? <a href="https://splashingspray.itch.io/beer-pong">Open it on itch.io</a>.</p>
      </div>
      <div class="hero-copy">
        <h1 id="game-title">Free Beer Pong <em>Online Game</em></h1>
        <p>Aim, throw, and sink every cup. Play instantly in your browser—no download, no signup, just one more round.</p>
      </div>
    </section>
    <aside class="ad-slot" aria-label="Advertisement"><span>Advertisement</span></aside>
    <section id="more-games" aria-labelledby="more-games-title">
      <h2 id="more-games-title">More games to try</h2>
      <div class="game-grid" data-game-grid></div>
      <p class="notice" data-notice role="status" aria-live="polite"></p>
    </section>
    <article id="how-to-play">
      <h2>How to play Beer Pong online</h2>
      <p>Learn the controls, build a repeatable throw, and discover the rules and variations that make every rack different.</p>
    </article>
    <section id="about" aria-labelledby="related-title">
      <h2 id="related-title">Explore more table games</h2>
      <div class="category-grid"></div>
    </section>
  </main>
  <footer>
    <a href="about.html">About</a>
    <a href="contact.html">Contact</a>
    <a href="privacy.html">Privacy Policy</a>
    <a href="terms.html">Terms</a>
  </footer>
</body>
</html>
```

- [ ] **Step 4: Run the contract test**

Run: `npm test`

Expected: PASS for both homepage tests.

- [ ] **Step 5: Commit**

```bash
git add package.json index.html tests/content.test.mjs
git commit -m "feat: establish static beer pong page contract"
```

---

### Task 2: Implement the Related-Game Catalog

**Files:**
- Create: `assets/js/games.js`
- Create: `tests/games.test.mjs`

**Interfaces:**
- Consumes: No earlier JavaScript modules.
- Produces: `RECOMMENDED_GAMES: readonly GameCard[]` and `getGameBySlug(slug: string): GameCard | undefined`, where `GameCard` has `slug`, `title`, `category`, and `art`.

- [ ] **Step 1: Write failing catalog tests**

Create `tests/games.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { RECOMMENDED_GAMES, getGameBySlug } from "../assets/js/games.js";

test("catalog has six unique, immutable cards", () => {
  assert.equal(RECOMMENDED_GAMES.length, 6);
  assert.equal(new Set(RECOMMENDED_GAMES.map(({ slug }) => slug)).size, 6);
  assert.ok(Object.isFrozen(RECOMMENDED_GAMES));
  assert.ok(RECOMMENDED_GAMES.every(Object.isFrozen));
});

test("slug lookup returns a known game and rejects an unknown slug", () => {
  assert.equal(getGameBySlug("trick-shot").title, "Trick Shot");
  assert.equal(getGameBySlug("missing"), undefined);
});
```

- [ ] **Step 2: Run the catalog tests and verify failure**

Run: `node --test tests/games.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `assets/js/games.js`.

- [ ] **Step 3: Add the immutable catalog**

Create `assets/js/games.js`:

```js
const cards = [
  { slug: "trick-shot", title: "Trick Shot", category: "Skill", art: "angle" },
  { slug: "cup-stack", title: "Cup Stack", category: "Speed", art: "stack" },
  { slug: "table-champ", title: "Table Champ", category: "Arcade", art: "table" },
  { slug: "party-darts", title: "Party Darts", category: "Precision", art: "target" },
  { slug: "ball-toss", title: "Ball Toss", category: "Casual", art: "toss" },
  { slug: "bar-arcade", title: "Bar Arcade", category: "Collection", art: "cabinet" },
].map((card) => Object.freeze(card));

export const RECOMMENDED_GAMES = Object.freeze(cards);

export function getGameBySlug(slug) {
  return RECOMMENDED_GAMES.find((game) => game.slug === slug);
}
```

- [ ] **Step 4: Run all tests**

Run: `npm test`

Expected: PASS for four tests.

- [ ] **Step 5: Commit**

```bash
git add assets/js/games.js tests/games.test.mjs
git commit -m "feat: add related game catalog"
```

---

### Task 3: Build and Test the Game-Shell Controller

**Files:**
- Create: `assets/js/game-shell.js`
- Create: `tests/game-shell.test.mjs`

**Interfaces:**
- Consumes: DOM-like `shell`, `frame`, `status`, `fallback`, and `fullscreenButton` objects plus injectable timer functions.
- Produces: `createGameShellController(options): { start(): void, markLoaded(): void, enterFullscreen(): Promise<boolean>, destroy(): void }`.

- [ ] **Step 1: Write failing controller tests**

Create `tests/game-shell.test.mjs`:

```js
import assert from "node:assert/strict";
import test from "node:test";
import { createGameShellController } from "../assets/js/game-shell.js";

function fixture({ requestFullscreen } = {}) {
  const listeners = new Map();
  let timeoutCallback;
  const frame = {
    addEventListener(type, handler) { listeners.set(type, handler); },
    removeEventListener(type) { listeners.delete(type); },
  };
  const shell = { requestFullscreen };
  const status = { textContent: "" };
  const fallback = { hidden: true };
  const fullscreenButton = { hidden: false };
  const controller = createGameShellController({
    shell,
    frame,
    status,
    fallback,
    fullscreenButton,
    setTimer(callback) { timeoutCallback = callback; return 1; },
    clearTimer() {},
    fullscreenEnabled: true,
  });
  return { controller, status, fallback, fullscreenButton, listeners, timeout: () => timeoutCallback() };
}

test("late game shows recovery state after 12 seconds", () => {
  const view = fixture();
  view.controller.start();
  view.timeout();
  assert.equal(view.status.textContent, "Game connection is taking longer than expected.");
  assert.equal(view.fallback.hidden, false);
});

test("load event clears recovery state", () => {
  const view = fixture();
  view.controller.start();
  view.timeout();
  view.listeners.get("load")();
  assert.equal(view.status.textContent, "Live / WebGL");
  assert.equal(view.fallback.hidden, true);
});

test("fullscreen reports success and unsupported state", async () => {
  const supported = fixture({ requestFullscreen: async () => {} });
  assert.equal(await supported.controller.enterFullscreen(), true);
  const unsupported = fixture();
  assert.equal(await unsupported.controller.enterFullscreen(), false);
});
```

- [ ] **Step 2: Run the controller tests and verify failure**

Run: `node --test tests/game-shell.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `assets/js/game-shell.js`.

- [ ] **Step 3: Implement the controller**

Create `assets/js/game-shell.js`:

```js
export function createGameShellController({
  shell,
  frame,
  status,
  fallback,
  fullscreenButton,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
  fullscreenEnabled = Boolean(globalThis.document?.fullscreenEnabled),
}) {
  let timerId;

  function markLoaded() {
    clearTimer(timerId);
    status.textContent = "Live / WebGL";
    fallback.hidden = true;
  }

  function markSlow() {
    status.textContent = "Game connection is taking longer than expected.";
    fallback.hidden = false;
  }

  async function enterFullscreen() {
    if (!fullscreenEnabled || typeof shell.requestFullscreen !== "function") return false;
    await shell.requestFullscreen();
    return true;
  }

  function start() {
    fullscreenButton.hidden = !fullscreenEnabled;
    frame.addEventListener("load", markLoaded);
    timerId = setTimer(markSlow, 12_000);
  }

  function destroy() {
    clearTimer(timerId);
    frame.removeEventListener("load", markLoaded);
  }

  return { start, markLoaded, enterFullscreen, destroy };
}
```

- [ ] **Step 4: Run all tests**

Run: `npm test`

Expected: PASS for seven tests.

- [ ] **Step 5: Commit**

```bash
git add assets/js/game-shell.js tests/game-shell.test.mjs
git commit -m "feat: add resilient webgl game shell"
```

---

### Task 4: Connect Page Interactions and Complete the Visual System

**Files:**
- Create: `assets/js/site.js`
- Create: `assets/css/site.css`
- Create: `assets/favicon.svg`
- Create: `assets/social-preview.svg`
- Modify: `index.html`
- Modify: `tests/content.test.mjs`

**Interfaces:**
- Consumes: `getGameBySlug` and `createGameShellController`.
- Produces: initialized mobile menu, enhanced static cards, “Coming soon” status, iframe state, fullscreen action, and the shared class vocabulary used by supporting pages.

- [ ] **Step 1: Expand static tests for enhancement hooks and assets**

Append to `tests/content.test.mjs`:

```js
test("homepage wires shared assets and progressive-enhancement hooks", async () => {
  const [html, css, script] = await Promise.all([
    read("index.html"),
    read("assets/css/site.css"),
    read("assets/js/site.js"),
  ]);
  assert.match(html, /data-game-shell/);
  assert.match(html, /data-game-grid/);
  assert.match(html, /aria-live="polite"/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
  assert.match(script, /createGameShellController/);
  assert.match(script, /getGameBySlug/);
  assert.equal((html.match(/data-game-slug=/g) ?? []).length, 6);
});
```

- [ ] **Step 2: Run the expanded content test and verify failure**

Run: `node --test tests/content.test.mjs`

Expected: FAIL because the CSS and site initializer do not exist.

- [ ] **Step 3: Implement page initialization**

Create `assets/js/site.js`:

```js
import { createGameShellController } from "./game-shell.js";
import { getGameBySlug } from "./games.js";

const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");
menuButton?.addEventListener("click", () => {
  const expanded = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!expanded));
  nav.dataset.open = String(!expanded);
});

const notice = document.querySelector("[data-notice]");
for (const button of document.querySelectorAll("[data-game-slug]")) {
  const game = getGameBySlug(button.dataset.gameSlug);
  if (!game) continue;
  button.addEventListener("click", () => {
    notice.textContent = `${game.title} is coming soon.`;
  });
}

const shell = document.querySelector("[data-game-shell]");
const frame = document.querySelector("[data-game-frame]");
const status = document.querySelector("[data-game-status]");
const fallback = document.querySelector("[data-game-fallback]");
const fullscreenButton = document.querySelector("[data-fullscreen]");

if (shell && frame && status && fallback && fullscreenButton) {
  const game = createGameShellController({ shell, frame, status, fallback, fullscreenButton });
  game.start();
  fullscreenButton.addEventListener("click", () => game.enterFullscreen());
}
```

- [ ] **Step 4: Implement the shared stylesheet and original SVG artwork**

Create `assets/css/site.css` with exact design tokens and the complete rules for header, game shell, intro, advertisement, game cards, article, categories, legal-page reading layout, footer, breakpoints, focus, and reduced motion. Start the file with:

```css
:root {
  --ink: #090a09;
  --panel: #111210;
  --panel-raised: #181612;
  --paper: #f4eee4;
  --muted: #aca297;
  --line: #3b2a23;
  --hot: #ff4f28;
  --hot-bright: #ff6a3d;
  --gold: #f0b44a;
  --content: 1180px;
  --radius: 2px;
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  background:
    repeating-linear-gradient(0deg, transparent 0 6px, rgb(255 79 40 / 0.018) 7px),
    radial-gradient(circle at 50% 8%, #2c1812 0, var(--ink) 38rem);
  color: var(--paper);
  font-family: "Avenir Next", "Gill Sans", sans-serif;
}
body::before {
  content: "";
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(90deg, transparent 49.8%, rgb(255 79 40 / 0.035) 50%, transparent 50.2%);
  z-index: -1;
}
a { color: inherit; }
button { font: inherit; }
:focus-visible { outline: 3px solid var(--hot-bright); outline-offset: 4px; }
.skip-link {
  position: fixed;
  left: 1rem;
  top: 1rem;
  z-index: 20;
  transform: translateY(-180%);
  padding: .75rem 1rem;
  background: var(--hot);
  color: #090909;
  font-weight: 800;
}
.skip-link:focus { transform: translateY(0); }
.site-header {
  width: min(calc(100% - 2rem), var(--content));
  min-height: 4.5rem;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
}
.wordmark {
  color: var(--hot);
  font: 900 1.5rem/1 "Avenir Next Condensed", "DIN Condensed", Impact, sans-serif;
  letter-spacing: -.04em;
  text-decoration: none;
}
#site-nav { display: flex; align-items: center; gap: 1.5rem; }
#site-nav a {
  color: var(--muted);
  font-size: .75rem;
  font-weight: 700;
  letter-spacing: .1em;
  text-decoration: none;
  text-transform: uppercase;
}
#site-nav a:hover { color: var(--paper); }
.menu-toggle {
  display: none;
  min-width: 44px;
  min-height: 44px;
  color: var(--paper);
  background: transparent;
  border: 1px solid var(--line);
}
main { width: min(calc(100% - 2rem), var(--content)); margin: 0 auto; }
.game-section { padding: 1.5rem 0 0; }
.game-status {
  min-height: 2.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 .85rem;
  border: 1px solid var(--line);
  border-bottom: 0;
  color: var(--hot-bright);
  background: #0d0d0c;
  font: 700 .7rem/1 "Avenir Next", "Gill Sans", sans-serif;
  letter-spacing: .12em;
  text-transform: uppercase;
}
.game-status button {
  min-height: 2rem;
  color: var(--paper);
  background: transparent;
  border: 0;
  cursor: pointer;
  text-transform: uppercase;
}
.game-shell {
  aspect-ratio: 16 / 9;
  position: relative;
  overflow: hidden;
  border: 1px solid #7a3828;
  background: radial-gradient(circle at 50% 35%, #3b1b12, #090a09 58%);
  box-shadow: 0 0 3.5rem rgb(255 79 40 / .12);
  animation: game-arrival .7s ease-out both;
}
.game-shell iframe { width: 100%; height: 100%; border: 0; display: block; }
.game-fallback {
  position: absolute;
  inset: auto 1rem 1rem;
  margin: 0;
  padding: .9rem 1rem;
  color: var(--paper);
  background: rgb(9 10 9 / .94);
  border: 1px solid var(--hot);
}
.game-fallback a { color: var(--hot-bright); }
.hero-copy {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(16rem, .55fr);
  align-items: end;
  gap: 2rem;
  padding: 2.25rem 0 2.5rem;
  border-bottom: 1px solid var(--line);
}
.hero-copy h1,
.guide h2,
#more-games h2,
#about h2,
.legal-page h1 {
  margin: 0;
  font-family: "Avenir Next Condensed", "DIN Condensed", Impact, sans-serif;
  font-weight: 900;
  letter-spacing: -.035em;
  line-height: .9;
  text-transform: uppercase;
}
.hero-copy h1 { max-width: 12ch; font-size: clamp(3.25rem, 8vw, 7.5rem); }
.hero-copy h1 em { display: block; color: var(--hot); font-style: normal; }
.hero-copy p { margin: 0; color: var(--muted); font-size: 1rem; line-height: 1.7; }
.capability-list {
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
}
.capability-list li {
  padding: .5rem .65rem;
  border: 1px solid var(--line);
  color: var(--gold);
  font: 700 .68rem/1 "Avenir Next", "Gill Sans", sans-serif;
  letter-spacing: .08em;
  text-transform: uppercase;
}
.ad-slot {
  min-height: 7.5rem;
  margin: 2rem 0 4.5rem;
  display: grid;
  place-items: center;
  border: 1px dashed #554039;
  color: #756b65;
  font-size: .68rem;
  letter-spacing: .14em;
  text-transform: uppercase;
}
#more-games,
#about { padding: 0 0 5rem; }
#more-games h2,
#about h2,
.guide h2 { font-size: clamp(2.5rem, 5vw, 4.75rem); }
.game-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 1.5rem;
}
.game-card {
  min-height: 13rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  color: var(--paper);
  background: linear-gradient(145deg, #171715, #20110d);
  border: 1px solid var(--line);
  cursor: pointer;
  overflow: hidden;
  transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease;
}
.game-card:hover {
  transform: translateY(-4px);
  border-color: #7a3828;
  box-shadow: 0 1rem 2rem rgb(0 0 0 / .26);
}
.game-card small {
  margin-top: auto;
  color: var(--hot-bright);
  font-size: .65rem;
  letter-spacing: .12em;
  text-transform: uppercase;
}
.game-card strong {
  margin-top: .35rem;
  font: 800 1.55rem/1 "Avenir Next Condensed", "DIN Condensed", Impact, sans-serif;
  text-transform: uppercase;
}
.game-card__art { width: 100%; min-height: 7rem; position: relative; display: block; }
.game-card__art::before,
.game-card__art::after { content: ""; position: absolute; }
.art-angle .game-card__art::before,
.art-toss .game-card__art::before {
  width: 2.4rem;
  height: 3.2rem;
  left: 48%;
  bottom: .5rem;
  background: linear-gradient(90deg, #8f2018, var(--hot), #a32b1d);
  clip-path: polygon(10% 0, 90% 0, 76% 100%, 24% 100%);
}
.art-angle .game-card__art::after,
.art-toss .game-card__art::after {
  width: 1.1rem;
  aspect-ratio: 1;
  left: 22%;
  top: .35rem;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 2.5rem 1.6rem 0 -.35rem rgb(255 79 40 / .24);
}
.art-stack .game-card__art::before {
  inset: 1rem 16%;
  background: repeating-linear-gradient(90deg, transparent 0 1.2rem, var(--hot) 1.25rem 2.4rem);
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
}
.art-table .game-card__art::before {
  inset: 1.1rem 6% 1.6rem;
  border: .4rem solid #7a3828;
  background: #243328;
  transform: perspective(8rem) rotateX(18deg);
}
.art-target .game-card__art::before {
  width: 5.5rem;
  aspect-ratio: 1;
  left: calc(50% - 2.75rem);
  top: .25rem;
  border-radius: 50%;
  background: repeating-radial-gradient(circle, var(--hot) 0 .7rem, #161616 .75rem 1.4rem);
}
.art-cabinet .game-card__art::before {
  width: 4rem;
  height: 6rem;
  left: calc(50% - 2rem);
  top: .2rem;
  border: .35rem solid var(--hot);
  background: linear-gradient(#233329 0 55%, #121212 55%);
  box-shadow: .8rem .8rem 0 #351810;
}
.notice { min-height: 1.5rem; color: var(--gold); }
.guide {
  display: grid;
  grid-template-columns: minmax(13rem, .55fr) minmax(0, 1.45fr);
  gap: 3rem 5rem;
  padding: 5rem 0;
  border-top: 1px solid var(--line);
  color: #c8bfb6;
}
.guide > header { grid-row: 1 / span 8; }
.guide section,
.guide > p { grid-column: 2; }
.guide h3 { margin: 0 0 .75rem; color: var(--paper); font: 800 1.5rem/1 "Avenir Next Condensed", "DIN Condensed", Impact, sans-serif; text-transform: uppercase; }
.guide p { line-height: 1.8; }
.eyebrow { color: var(--hot); font-size: .7rem; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; }
.guide details { padding: 1rem 0; border-top: 1px solid var(--line); }
.guide summary { color: var(--paper); cursor: pointer; font-weight: 700; }
.responsible-note { padding: 1rem; border-left: 3px solid var(--hot); background: var(--panel); }
.category-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-top: 1.5rem; }
.category-card { min-height: 7rem; padding: 1rem; border: 1px solid var(--line); color: var(--paper); background: var(--panel); }
.site-footer,
footer {
  width: min(calc(100% - 2rem), var(--content));
  min-height: 7rem;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 1.5rem;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: .75rem;
}
footer a:hover { color: var(--hot-bright); }
.legal-page { max-width: 48rem; min-height: 70vh; padding: 5rem 0; }
.legal-page h1 { font-size: clamp(3rem, 7vw, 6rem); }
.legal-page h2 { margin-top: 2.5rem; color: var(--paper); font-family: "Avenir Next Condensed", "DIN Condensed", Impact, sans-serif; text-transform: uppercase; }
.legal-page p,
.legal-page li { color: #c8bfb6; line-height: 1.8; }
@keyframes game-arrival {
  from { opacity: 0; transform: translateY(1rem); }
  to { opacity: 1; transform: none; }
}
@media (max-width: 760px) {
  .site-header { position: relative; }
  .menu-toggle { display: inline-grid; place-items: center; }
  #site-nav {
    position: absolute;
    z-index: 10;
    inset: 4rem 0 auto;
    padding: 1rem;
    flex-direction: column;
    align-items: stretch;
    background: #0d0d0c;
    border: 1px solid var(--line);
  }
  #site-nav:not([data-open="true"]) { display: none; }
  #site-nav a { min-height: 44px; display: flex; align-items: center; }
  .hero-copy,
  .guide { grid-template-columns: 1fr; gap: 1.5rem; }
  .hero-copy h1 { font-size: clamp(3.4rem, 16vw, 5.5rem); }
  .guide > header,
  .guide section,
  .guide > p { grid-column: 1; grid-row: auto; }
  .game-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .category-grid { grid-template-columns: repeat(2, 1fr); }
  footer { flex-wrap: wrap; padding: 1.5rem 0; }
}
@media (max-width: 440px) {
  .game-grid { grid-template-columns: 1fr; }
  .category-grid { grid-template-columns: 1fr; }
  .game-section { padding-top: .75rem; }
  main,
  .site-header,
  footer { width: min(calc(100% - 1rem), var(--content)); }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}
```

Create `assets/favicon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="8" fill="#090a09"/>
  <path d="M15 22h34l-6 32H21z" fill="#ff4f28"/>
  <path d="M18 22h28" stroke="#f4eee4" stroke-width="4"/>
  <circle cx="42" cy="13" r="7" fill="#f0b44a"/>
</svg>
```

Create `assets/social-preview.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#090a09"/>
  <circle cx="884" cy="210" r="270" fill="#351810"/>
  <path d="M760 250h270l-47 260H807z" fill="#ff4f28"/>
  <path d="M784 250h222" stroke="#f4eee4" stroke-width="24"/>
  <circle cx="994" cy="140" r="54" fill="#f0b44a"/>
  <text x="80" y="125" fill="#ff4f28" font-family="sans-serif" font-size="40" font-weight="900">BEER//PONG</text>
  <text x="80" y="290" fill="#f4eee4" font-family="sans-serif" font-size="104" font-weight="900">PLAY FREE</text>
  <text x="80" y="394" fill="#f4eee4" font-family="sans-serif" font-size="104" font-weight="900">ONLINE</text>
  <text x="84" y="475" fill="#aca297" font-family="sans-serif" font-size="30">AIM · THROW · CLEAR THE RACK</text>
</svg>
```

- [ ] **Step 5: Complete the homepage enhancement markup**

Add the capability list after the hero description:

```html
<ul class="capability-list" aria-label="Game capabilities">
  <li>Free to play</li>
  <li>Fullscreen ready</li>
  <li>Desktop + mobile</li>
</ul>
```

Replace the empty `[data-game-grid]` with six readable cards:

```html
<div class="game-grid" data-game-grid>
  <button class="game-card art-angle" type="button" data-game-slug="trick-shot"><span class="game-card__art" aria-hidden="true"></span><small>Skill</small><strong>Trick Shot</strong></button>
  <button class="game-card art-stack" type="button" data-game-slug="cup-stack"><span class="game-card__art" aria-hidden="true"></span><small>Speed</small><strong>Cup Stack</strong></button>
  <button class="game-card art-table" type="button" data-game-slug="table-champ"><span class="game-card__art" aria-hidden="true"></span><small>Arcade</small><strong>Table Champ</strong></button>
  <button class="game-card art-target" type="button" data-game-slug="party-darts"><span class="game-card__art" aria-hidden="true"></span><small>Precision</small><strong>Party Darts</strong></button>
  <button class="game-card art-toss" type="button" data-game-slug="ball-toss"><span class="game-card__art" aria-hidden="true"></span><small>Casual</small><strong>Ball Toss</strong></button>
  <button class="game-card art-cabinet" type="button" data-game-slug="bar-arcade"><span class="game-card__art" aria-hidden="true"></span><small>Collection</small><strong>Bar Arcade</strong></button>
</div>
```

Fill the related category grid with:

```html
<div class="category-grid">
  <div class="category-card"><p class="eyebrow">Category / 01</p><h3>Party Games</h3><p>Quick challenges built for friendly competition.</p></div>
  <div class="category-card"><p class="eyebrow">Category / 02</p><h3>Trick-Shot Games</h3><p>Accuracy games that reward creative angles.</p></div>
  <div class="category-card"><p class="eyebrow">Category / 03</p><h3>Table Games</h3><p>Arcade takes on familiar tabletop skills.</p></div>
  <div class="category-card"><p class="eyebrow">Category / 04</p><h3>Beer Pong Variations</h3><p>Solo, timed, and precision-focused rule ideas.</p></div>
</div>
```

- [ ] **Step 6: Run tests**

Run: `npm test`

Expected: PASS for eight tests.

- [ ] **Step 7: Commit**

```bash
git add index.html assets/css/site.css assets/js/site.js assets/favicon.svg assets/social-preview.svg tests/content.test.mjs
git commit -m "feat: add orange arcade interface and interactions"
```

---

### Task 5: Add Original SEO Copy and Structured Data

**Files:**
- Modify: `index.html`
- Modify: `tests/content.test.mjs`

**Interfaces:**
- Consumes: Homepage article and FAQ containers from Task 1 and final class vocabulary from Task 4.
- Produces: 600–700 visible guide words, visible FAQ answers, matching `VideoGame` and `FAQPage` JSON-LD.

- [ ] **Step 1: Add failing copy and metadata tests**

Append to `tests/content.test.mjs`:

```js
test("guide has 600–700 words and responsible virtual-game language", async () => {
  const html = await read("index.html");
  const article = html.match(/<article id="how-to-play"[^>]*>([\s\S]*?)<\/article>/)?.[1] ?? "";
  const visible = article.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
  const words = visible.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? [];
  assert.ok(words.length >= 600 && words.length <= 700, `guide has ${words.length} words`);
  assert.match(visible, /virtual skill game/i);
  assert.match(visible, /does not require.*drinking/i);
});

test("structured data mirrors visible game and FAQ content", async () => {
  const html = await read("index.html");
  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.match(html, /"@type":\s*"FAQPage"/);
  assert.match(html, /How do you aim in the Beer Pong game\?/);
  assert.doesNotMatch(html, /rel="canonical"/);
});
```

- [ ] **Step 2: Run the SEO tests and verify failure**

Run: `node --test tests/content.test.mjs`

Expected: FAIL because the guide is shorter than 600 words and JSON-LD is absent.

- [ ] **Step 3: Write the complete visible guide**

Replace the short introductory article with this finished guide:

```html
<article id="how-to-play" class="guide">
  <header class="guide__intro">
    <p class="eyebrow">Field manual / 01</p>
    <h2>How to play Beer Pong online</h2>
  </header>
  <section>
    <h3>Start with the controls</h3>
    <p>The browser version begins as soon as the WebGL player finishes loading. Use the on-screen control shown by the game to line up a throw. A good first round is about observation rather than speed. Watch where the ball starts, how the aiming motion changes, and how much arc the first shot creates. On a phone or tablet, use deliberate touches and avoid dragging outside the game frame. On a computer, keep the pointer movement smooth. Click or tap inside the frame once to give the game focus.</p>
    <p>Every miss is useful information. Note whether the ball landed short, sailed long, or passed to one side. Change one part of the next attempt instead of changing angle and power together. Small corrections make it easier to understand the game's physics and build a repeatable release.</p>
  </section>
  <section>
    <h3>Understand the goal and scoring</h3>
    <p>The objective is simple: send the ball into the cups arranged across the table and clear the rack. The embedded game communicates successful shots and the current round inside its own frame, so follow those prompts for the exact score and remaining attempts. This page does not add a separate score or change the game's rules. Its role is to keep the game easy to reach and explain the skills that help.</p>
    <p>Real-world Beer Pong has many local rule sets, but a browser version can simplify them. Concentrate on the immediate goal displayed by the game instead of assuming that a house rule applies. If a cup disappears or the formation changes after a successful shot, use the new gaps as visual reference points. As the rack becomes smaller, accuracy matters more because there are fewer nearby cups to catch an imperfect throw.</p>
  </section>
  <section>
    <h3>Improve your aim</h3>
    <p>Choose one cup near the center for your first reference shot. Center targets make left-and-right errors easier to read. After the throw, compare the ball's path with the cup rim. If it crossed the correct line but missed long, reduce the release slightly. If it fell short, add a little more power while keeping the angle stable. For side misses, adjust horizontally and preserve the power that already produced the right distance.</p>
    <p>Use the front rim, back rim, or a fixed mark on the table as an aiming cue. The best cue is the one you can find again before every attempt. Avoid chasing the moving ball with a last-second correction; a calm setup usually produces a cleaner result. When you sink a difficult cup, repeat the successful motion before experimenting. Consistency turns a lucky shot into a method.</p>
  </section>
  <section>
    <h3>Popular Beer Pong variations</h3>
    <p>The familiar triangle rack is only one way to organize a Beer Pong challenge. A solo practice round focuses on clearing a fixed rack with as few attempts as possible. A speed round adds time pressure and rewards quick recovery after a miss. A trick-shot challenge asks players to use a higher arc, a banked path, or another self-imposed constraint. These formats work well as personal goals even when the embedded game does not track them automatically.</p>
    <p>In social versions, players often rearrange the remaining cups, count bounce shots differently, or agree on a final redemption round. Those are community traditions rather than universal rules. For a browser session, keep the variation simple: record the number of attempts, race a friend on the same device, or try to beat your previous cleanest rack. The competition comes from precision and improvement, not from drinking.</p>
  </section>
  <section>
    <h3>Frequently asked questions</h3>
    <details><summary>How do you aim in the Beer Pong game?</summary><p>Use a consistent reference point, make one small adjustment after each miss, and repeat the release that produced your closest shot.</p></details>
    <details><summary>Can I play Beer Pong on mobile?</summary><p>Yes. The page scales to mobile screens, although WebGL performance and touch behavior depend on the device and browser.</p></details>
    <details><summary>Do I need to download anything?</summary><p>No. The game runs in a supported browser through the embedded itch.io WebGL player.</p></details>
  </section>
  <p class="responsible-note">This page presents Beer Pong as a virtual skill game. Playing it does not require alcohol or real-world drinking, and the challenge is designed around timing, observation, and accurate control.</p>
</article>
```

- [ ] **Step 4: Add matching JSON-LD**

Add this script before `</head>`:

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "VideoGame",
      "name": "Beer Pong",
      "description": "A free browser Beer Pong skill game focused on aiming and clearing a rack of cups.",
      "applicationCategory": "Game",
      "gamePlatform": "Web browser",
      "playMode": "SinglePlayer",
      "isAccessibleForFree": true
    },
    {
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "How do you aim in the Beer Pong game?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Use a consistent reference point, make one small adjustment after each miss, and repeat the release that produced your closest shot."
          }
        },
        {
          "@type": "Question",
          "name": "Can I play Beer Pong on mobile?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Yes. The page scales to mobile screens, although WebGL performance and touch behavior depend on the device and browser."
          }
        },
        {
          "@type": "Question",
          "name": "Do I need to download anything?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "No. The game runs in a supported browser through the embedded itch.io WebGL player."
          }
        }
      ]
    }
  ]
}
</script>
```

- [ ] **Step 5: Run all tests**

Run: `npm test`

Expected: PASS for ten tests and a reported guide word count inside the allowed range.

- [ ] **Step 6: Commit**

```bash
git add index.html tests/content.test.mjs
git commit -m "feat: add original beer pong guide and schema"
```

---

### Task 6: Add Supporting Pages and Crawler Files

**Files:**
- Create: `about.html`
- Create: `contact.html`
- Create: `privacy.html`
- Create: `terms.html`
- Create: `scripts/generate-support-pages.mjs`
- Create: `robots.txt`
- Modify: `tests/content.test.mjs`

**Interfaces:**
- Consumes: Shared stylesheet and footer link contract.
- Produces: Four non-dead supporting-page destinations and a five-page crawl inventory.

- [ ] **Step 1: Write failing supporting-page tests**

Append to `tests/content.test.mjs`:

```js
test("supporting pages are complete and share navigation", async () => {
  for (const path of ["about.html", "contact.html", "privacy.html", "terms.html"]) {
    const html = await read(path);
    assert.match(html, /<!doctype html>/i);
    assert.match(html, /href="assets\/css\/site\.css"/);
    assert.match(html, /href="index\.html"/);
    assert.match(html, /<main[^>]+class="legal-page"/);
    assert.doesNotMatch(html, /example\.com|TBD|TODO/i);
  }
});

test("robots policy allows the static site to be crawled", async () => {
  const robots = await read("robots.txt");
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.doesNotMatch(robots, /Sitemap:/);
});
```

- [ ] **Step 2: Run supporting-page tests and verify failure**

Run: `node --test tests/content.test.mjs`

Expected: FAIL because the supporting pages and robots policy do not exist.

- [ ] **Step 3: Generate the four supporting pages from exact content**

Create `scripts/generate-support-pages.mjs`:

```js
import { writeFile } from "node:fs/promises";

const pages = {
  about: {
    title: "About Beer Pong Game Online",
    description: "Learn what Beer Pong Game Online offers and where the embedded browser game comes from.",
    body: `
      <p class="eyebrow">Site notes / 01</p>
      <h1>About this site</h1>
      <p>Beer Pong Game Online is an independent, single-game website built to make a browser-based skill game easy to find, play, and understand. The homepage combines an immediately available game frame with practical guidance about aiming, controls, and familiar Beer Pong variations.</p>
      <h2>Game source</h2>
      <p>The embedded Beer Pong game was created by Splashing Spray and is delivered through itch.io. This website does not modify, repackage, or claim ownership of that game. Visit the <a href="https://splashingspray.itch.io/beer-pong">original itch.io page</a> for the creator's publication and game-specific information.</p>
      <h2>Editorial approach</h2>
      <p>The surrounding guide is written for browser-game players. It treats Beer Pong as a virtual accuracy challenge and does not require or encourage real-world drinking.</p>`,
  },
  contact: {
    title: "Contact — Beer Pong Game Online",
    description: "Find the correct place to ask about the website or the embedded Beer Pong game.",
    body: `
      <p class="eyebrow">Site notes / 02</p>
      <h1>Contact</h1>
      <p>Public contact details for this website are not currently listed. This page will be updated when an official editorial contact address is available.</p>
      <h2>Game support</h2>
      <p>For questions about gameplay, compatibility, or the original release, visit the <a href="https://splashingspray.itch.io/beer-pong">Beer Pong page on itch.io</a>. The game is created and hosted by a third party, so this website cannot provide account, save-data, or technical support for the game itself.</p>
      <h2>Website feedback</h2>
      <p>If you notice an accessibility, content, or layout issue, keep the page URL and a short description of what happened. Those details will help once the official contact channel is published.</p>`,
  },
  privacy: {
    title: "Privacy Policy — Beer Pong Game Online",
    description: "Read the privacy policy for the static Beer Pong Game Online website and its embedded third-party game.",
    body: `
      <p class="eyebrow">Effective July 23, 2026</p>
      <h1>Privacy policy</h1>
      <p>This website is a static browser experience. It does not currently offer accounts, accept form submissions, or operate its own analytics service.</p>
      <h2>Embedded game</h2>
      <p>The homepage loads a cross-origin WebGL game from itch.io infrastructure. When the game loads, your browser connects directly to that third party. itch.io or the game may receive standard request data such as your IP address, browser information, device information, and referring page, and may use browser storage according to its own policies.</p>
      <h2>Local interface state</h2>
      <p>The website uses in-page JavaScript for navigation, fullscreen controls, load status, and related-game notices. The initial release does not send that interface state to this website's server.</p>
      <h2>Advertising</h2>
      <p>The page contains a reserved advertisement area, but the initial release does not include live AdSense code. This policy must be updated before advertising or additional measurement technology is activated.</p>
      <h2>Your choices</h2>
      <p>You can block third-party content through browser settings or content controls. Doing so may prevent the embedded game from loading. You can instead open the creator's itch.io page using the fallback link.</p>`,
  },
  terms: {
    title: "Terms of Use — Beer Pong Game Online",
    description: "Read the terms that apply when using Beer Pong Game Online and its third-party embedded game.",
    body: `
      <p class="eyebrow">Effective July 23, 2026</p>
      <h1>Terms of use</h1>
      <p>By using this website, you agree to use it lawfully and to respect the rights of the website, the game creator, itch.io, and other visitors.</p>
      <h2>Third-party game</h2>
      <p>The embedded Beer Pong game is created by Splashing Spray and delivered through itch.io. All game ownership, availability, controls, and game-specific terms remain with their respective owners. Embedding the game does not imply sponsorship or endorsement.</p>
      <h2>Availability</h2>
      <p>The website and embedded game are provided on an as-available basis. Browser security settings, device limits, network conditions, or changes made by a third party may interrupt access. The fallback link is provided as a convenience and does not guarantee availability.</p>
      <h2>Acceptable use</h2>
      <p>Do not attempt to disrupt the website, bypass browser security, interfere with the embedded service, or use the content in a way that violates applicable law or third-party rights.</p>
      <h2>Informational content</h2>
      <p>The rules and tips on this site are general game guidance. They do not replace the instructions displayed inside the embedded game and do not encourage alcohol consumption.</p>`,
  },
};

const footer = `
  <footer>
    <a href="about.html">About</a>
    <a href="contact.html">Contact</a>
    <a href="privacy.html">Privacy Policy</a>
    <a href="terms.html">Terms</a>
  </footer>`;

function renderPage({ title, description, body }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#0a0908">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
  <header class="site-header">
    <a class="wordmark" href="index.html" aria-label="Beer Pong home">BEER//PONG</a>
    <nav aria-label="Supporting page"><a href="index.html">Back to game</a></nav>
  </header>
  <main class="legal-page">${body}</main>
  ${footer}
</body>
</html>
`;
}

await Promise.all(
  Object.entries(pages).map(([slug, page]) => writeFile(`${slug}.html`, renderPage(page))),
);
```

Run: `node scripts/generate-support-pages.mjs`

Expected: `about.html`, `contact.html`, `privacy.html`, and `terms.html` are created with no console output.

- [ ] **Step 4: Create the domain-neutral crawler policy**

Create `robots.txt`:

```text
User-agent: *
Allow: /
```

Do not add a `Sitemap` line or canonical metadata until the production domain is known.

- [ ] **Step 5: Run all tests**

Run: `npm test`

Expected: PASS for twelve tests.

- [ ] **Step 6: Commit**

```bash
git add about.html contact.html privacy.html terms.html scripts/generate-support-pages.mjs robots.txt tests/content.test.mjs
git commit -m "feat: add legal pages and crawl metadata"
```

---

### Task 7: Browser Verification, Source Review, and Publish

**Files:**
- Modify if its own verification fails: `index.html`
- Modify if its own verification fails: `about.html`
- Modify if its own verification fails: `contact.html`
- Modify if its own verification fails: `privacy.html`
- Modify if its own verification fails: `terms.html`
- Modify if its own verification fails: `assets/css/site.css`
- Modify if its own verification fails: `assets/js/site.js`
- Modify if its own verification fails: `assets/js/game-shell.js`
- Modify if its own verification fails: `tests/content.test.mjs`
- Modify if its own verification fails: `tests/game-shell.test.mjs`
- Create: None.

**Interfaces:**
- Consumes: The complete static site and test suite.
- Produces: Verified responsive behavior, clean source state, pushed `main` branch.

- [ ] **Step 1: Run automated checks**

Run:

```bash
npm test
git diff --check
git status --short
```

Expected: All twelve tests PASS, `git diff --check` prints nothing, and the worktree is clean before browser fixes.

- [ ] **Step 2: Start a local static server**

Run: `python3 -m http.server 4173`

Expected: Server listens on `http://localhost:4173`.

- [ ] **Step 3: Verify desktop behavior**

Open `http://localhost:4173` at `1440 × 1000` and confirm:

- Game iframe begins loading without an extra button.
- Header, game, H1, advertisement, six cards, guide, category area, and footer appear in the approved order.
- Fullscreen control either works or is hidden when unsupported.
- Clicking each card announces its exact “coming soon” message.
- No horizontal overflow or avoidable console errors appear.

- [ ] **Step 4: Verify tablet and mobile behavior**

Repeat at `768 × 1024` and `360 × 800`. Confirm:

- Navigation menu opens, closes, and exposes correct `aria-expanded`.
- Iframe remains within the viewport.
- Game cards use the expected two-column and one-column layouts.
- Touch targets are at least 44 CSS pixels.
- Keyboard focus order follows document order and focus rings remain visible.

- [ ] **Step 5: Verify resilience and reduced motion**

In browser tools:

- Block the itch.io iframe request and reload; after 12 seconds confirm the recovery message and working external itch.io link.
- Emulate `prefers-reduced-motion: reduce`; confirm scan/glow entrance animation is effectively removed.
- Open each footer page and confirm shared styling and return navigation.

- [ ] **Step 6: Correct observed defects and re-run checks**

For each observed defect, add or strengthen the smallest relevant Node test before changing implementation. Then run:

```bash
npm test
git diff --check
```

Expected: All tests PASS and no whitespace errors remain.

- [ ] **Step 7: Commit verification fixes if any**

```bash
git add index.html about.html contact.html privacy.html terms.html assets tests robots.txt
git commit -m "fix: resolve browser verification findings"
```

Skip this commit only when Step 6 produced no file changes.

- [ ] **Step 8: Push the verified branch**

Run:

```bash
git push -u origin main
```

Expected: GitHub reports `main -> main` and establishes upstream tracking.
