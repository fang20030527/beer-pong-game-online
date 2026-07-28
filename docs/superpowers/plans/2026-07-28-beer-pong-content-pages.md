# Beer Pong Content Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build five polished, indexable Beer Pong guide pages at clean directory URLs and connect them to the homepage, navigation, build output, and sitemap.

**Architecture:** A focused data module defines metadata, sections, FAQs, and related guides for each page. A static generator renders those definitions through one semantic HTML template into route directories, while a dedicated stylesheet extends the existing visual language. The homepage, build script, and sitemap expose the new cluster using normal crawlable links.

**Tech Stack:** Static HTML5, CSS, vanilla JavaScript ES modules, Node.js `fs/promises`, Node test runner, existing site analytics and build scripts.

## Global Constraints

- Routes must be `/how-to-play/`, `/rules/`, `/aim-tips/`, `/variations/`, and `/beer-pong-setup/`.
- Each route must be emitted as `<route>/index.html` and use its trailing-slash canonical URL.
- Content must be browser-game-first, with real-world play clearly labeled as common or optional rather than universally official.
- Each page must contain 800–1,200 English words, one H1, an above-the-fold direct answer, four or five visible FAQs, and two or three related-guide links.
- Visible FAQs and `FAQPage` JSON-LD must come from the same data.
- Each page must include `Article`, `BreadcrumbList`, and `FAQPage` structured data without unsupported author, rating, or date claims.
- Pages must remain readable and navigable without JavaScript.
- New page-specific styles must live in `assets/css/guides.css` and load after `assets/css/site.css`.
- All new internal guide links must use canonical directory paths with trailing slashes.
- No CMS, database, new dependency, new language, or game-mechanics change is included.

---

## File Structure

### New files

- `scripts/content-pages/data.mjs` — owns the five page definitions and validates their required fields.
- `scripts/content-pages/render.mjs` — owns HTML escaping, shared layout rendering, JSON-LD generation, and route file output.
- `scripts/generate-content-pages.mjs` — small orchestration entry point that validates and renders all page definitions.
- `assets/css/guides.css` — owns content-page layout, modules, responsive rules, and page entrance treatment.
- `tests/content-pages.test.mjs` — owns content-route, SEO, schema, word-count, and internal-link assertions.
- `how-to-play/index.html` — generated output.
- `rules/index.html` — generated output.
- `aim-tips/index.html` — generated output.
- `variations/index.html` — generated output.
- `beer-pong-setup/index.html` — generated output.

### Modified files

- `package.json` — adds content generation to `build` and a direct `generate:content` command.
- `scripts/build-site.mjs` — copies the five generated route directories to `dist/client`.
- `assets/js/site.js` — keeps the existing menu enhancement safe on guide pages without initializing absent game UI.
- `index.html` — adds the five-guide hub, canonical guide navigation, and a concise homepage guide summary.
- `assets/css/site.css` — styles only the new homepage guide hub, leaving guide-page rules in `guides.css`.
- `sitemap.xml` — adds the five canonical trailing-slash URLs.
- `STRUCTURE.md` — documents the expanded sitemap.
- `tests/content.test.mjs` — expands shared navigation, sitemap, and build-source assertions.

---

### Task 1: Define and validate the content-page model

**Files:**
- Create: `scripts/content-pages/data.mjs`
- Create: `tests/content-pages.test.mjs`

**Interfaces:**
- Produces: `CONTENT_PAGES: ReadonlyArray<ContentPage>`
- Produces: `validateContentPages(pages: ContentPage[]): void`
- `ContentPage` fields: `slug`, `sectionNumber`, `title`, `description`, `eyebrow`, `h1`, `directAnswer`, `primaryKeywords`, `toc`, `sections`, `faqs`, `relatedSlugs`
- `sections` entries: `{ id: string, heading: string, html: string }`
- `faqs` entries: `{ question: string, answer: string }`

- [ ] **Step 1: Write model tests that fail because the data module does not exist**

Add this initial test file:

```js
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CONTENT_PAGES,
  validateContentPages,
} from "../scripts/content-pages/data.mjs";

const EXPECTED_SLUGS = [
  "how-to-play",
  "rules",
  "aim-tips",
  "variations",
  "beer-pong-setup",
];

test("content model defines exactly the five approved routes", () => {
  assert.deepEqual(
    CONTENT_PAGES.map(({ slug }) => slug),
    EXPECTED_SLUGS,
  );
});

test("every seed definition has unique SEO fields", () => {
  assert.equal(new Set(CONTENT_PAGES.map(({ title }) => title)).size, 5);
  assert.equal(new Set(CONTENT_PAGES.map(({ description }) => description)).size, 5);
  assert.equal(new Set(CONTENT_PAGES.map(({ h1 }) => h1)).size, 5);

  for (const page of CONTENT_PAGES) {
    assert.match(page.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(page.title.length >= 35 && page.title.length <= 65);
    assert.ok(page.description.length >= 120 && page.description.length <= 165);
    assert.ok(page.directAnswer.length >= 90);
    assert.ok(page.relatedSlugs.length >= 2 && page.relatedSlugs.length <= 3);
    assert.ok(page.relatedSlugs.every((slug) => slug !== page.slug));
  }
});

test("validation rejects duplicate routes and missing relationships", () => {
  const completePages = CONTENT_PAGES.map((page) => ({
    ...page,
    toc: [
      { id: "one", label: "One" },
      { id: "two", label: "Two" },
      { id: "three", label: "Three" },
      { id: "four", label: "Four" },
    ],
    sections: [
      { id: "one", heading: "One", html: "<p>One.</p>" },
      { id: "two", heading: "Two", html: "<p>Two.</p>" },
      { id: "three", heading: "Three", html: "<p>Three.</p>" },
      { id: "four", heading: "Four", html: "<p>Four.</p>" },
    ],
    faqs: [
      { question: "One?", answer: "One." },
      { question: "Two?", answer: "Two." },
      { question: "Three?", answer: "Three." },
      { question: "Four?", answer: "Four." },
    ],
    relatedSlugs: [...page.relatedSlugs],
  }));
  assert.doesNotThrow(() => validateContentPages(completePages));

  const duplicate = structuredClone(completePages);
  duplicate[1].slug = duplicate[0].slug;
  assert.throws(() => validateContentPages(duplicate), /unique slug/i);

  const brokenLink = structuredClone(completePages);
  brokenLink[0].relatedSlugs = ["missing-guide", "rules"];
  assert.throws(() => validateContentPages(brokenLink), /related guide/i);
});
```

- [ ] **Step 2: Run the focused test and verify the import failure**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `scripts/content-pages/data.mjs`.

- [ ] **Step 3: Implement the content model and validation**

Create `scripts/content-pages/data.mjs` with this validation boundary:

```js
const REQUIRED_STRING_FIELDS = [
  "slug",
  "sectionNumber",
  "title",
  "description",
  "eyebrow",
  "h1",
  "directAnswer",
];

function assertUnique(values, label) {
  if (new Set(values).size !== values.length) {
    throw new Error(`Content pages require a unique ${label}.`);
  }
}

export function validateContentPages(pages) {
  if (!Array.isArray(pages) || pages.length !== 5) {
    throw new Error("Content pages must contain exactly five definitions.");
  }

  for (const page of pages) {
    for (const field of REQUIRED_STRING_FIELDS) {
      if (typeof page[field] !== "string" || !page[field].trim()) {
        throw new Error(`${page.slug || "Content page"} requires ${field}.`);
      }
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(page.slug)) {
      throw new Error(`${page.slug} is not a valid directory slug.`);
    }

    if (!Array.isArray(page.primaryKeywords) || page.primaryKeywords.length === 0) {
      throw new Error(`${page.slug} requires primary keywords.`);
    }

    if (!Array.isArray(page.sections) || page.sections.length < 4) {
      throw new Error(`${page.slug} requires at least four sections.`);
    }

    if (!Array.isArray(page.toc) || page.toc.length !== page.sections.length) {
      throw new Error(`${page.slug} table of contents must match its sections.`);
    }

    if (!Array.isArray(page.faqs) || page.faqs.length < 4 || page.faqs.length > 5) {
      throw new Error(`${page.slug} requires four or five FAQs.`);
    }

    if (
      !Array.isArray(page.relatedSlugs)
      || page.relatedSlugs.length < 2
      || page.relatedSlugs.length > 3
    ) {
      throw new Error(`${page.slug} requires two or three related guides.`);
    }
  }

  const slugs = pages.map(({ slug }) => slug);
  assertUnique(slugs, "slug");
  assertUnique(pages.map(({ title }) => title), "title");
  assertUnique(pages.map(({ description }) => description), "description");
  assertUnique(pages.map(({ h1 }) => h1), "H1");

  const knownSlugs = new Set(slugs);
  for (const page of pages) {
    for (const relatedSlug of page.relatedSlugs) {
      if (relatedSlug === page.slug || !knownSlugs.has(relatedSlug)) {
        throw new Error(`${page.slug} contains an invalid related guide.`);
      }
    }
  }
}

export const CONTENT_PAGES = [
  {
    slug: "how-to-play",
    sectionNumber: "01",
    title: "How to Play Beer Pong — Online Game Guide",
    description: "Learn how to play Beer Pong online with clear controls, scoring goals, shot steps, beginner corrections, and a simple practice routine.",
    eyebrow: "Player guide / Start here",
    h1: "How to Play Beer Pong",
    directAnswer: "To play Beer Pong online, aim at a cup, set a repeatable arc, hold to build power, and release to throw. Clear all ten cups while using each miss to adjust only one part of your next shot.",
    primaryKeywords: ["how to play beer pong"],
    toc: [],
    sections: [],
    faqs: [],
    relatedSlugs: ["rules", "aim-tips"],
  },
  {
    slug: "rules",
    sectionNumber: "02",
    title: "Beer Pong Rules — Browser and Table Guide",
    description: "Understand Beer Pong rules for this browser game, plus common table rules, optional house rules, re-racks, bounce shots, and winning.",
    eyebrow: "Rules desk / Know the game",
    h1: "Beer Pong Rules",
    directAnswer: "In this browser game, one player throws repeatedly and clears the ten-cup rack; a shot counts when the ball enters a remaining cup. Real-world Beer Pong commonly uses teams and alternating turns, but bounce, re-rack, and redemption rules must be agreed before play.",
    primaryKeywords: ["beer pong rules"],
    toc: [],
    sections: [],
    faqs: [],
    relatedSlugs: ["how-to-play", "variations", "beer-pong-setup"],
  },
  {
    slug: "aim-tips",
    sectionNumber: "03",
    title: "Beer Pong Aim Tips — Improve Every Throw",
    description: "Use practical Beer Pong aim tips to control line, arc, and power, read each miss, make smaller corrections, and build a repeatable throw.",
    eyebrow: "Accuracy lab / Better throws",
    h1: "Beer Pong Aim Tips",
    directAnswer: "Better Beer Pong aim comes from repeating one setup and changing one variable at a time. Choose a fixed cup or rim reference, preserve the line when distance is wrong, preserve the power when direction is wrong, and judge the next correction from the closest miss.",
    primaryKeywords: ["beer pong aim tips", "how to aim in beer pong"],
    toc: [],
    sections: [],
    faqs: [],
    relatedSlugs: ["how-to-play", "variations"],
  },
  {
    slug: "variations",
    sectionNumber: "04",
    title: "Beer Pong Variations — Skill Game Modes",
    description: "Try Beer Pong variations for solo play, speed, accuracy, limited throws, trick shots, and friendly pass-and-play competition.",
    eyebrow: "Game modes / Change the challenge",
    h1: "Beer Pong Variations and Game Modes",
    directAnswer: "Beer Pong variations change the goal without changing the core throw. Try clearing a rack against the clock, limiting your total throws, scoring accuracy by cup difficulty, or taking turns on the same device. None of these formats requires alcohol.",
    primaryKeywords: ["beer pong variations", "beer pong game modes"],
    toc: [],
    sections: [],
    faqs: [],
    relatedSlugs: ["rules", "aim-tips"],
  },
  {
    slug: "beer-pong-setup",
    sectionNumber: "05",
    title: "Beer Pong Setup — Table and Cup Arrangement",
    description: "Build a clear Beer Pong setup with a ten-cup triangle, stable table space, suitable balls and cups, safer filling choices, and easy cleanup.",
    eyebrow: "Table setup / Build the rack",
    h1: "Beer Pong Table Setup",
    directAnswer: "A common Beer Pong setup places ten cups in a tight four-row triangle at each end of a stable table, with the single front cup pointing toward the center. Use clean cups, a lightweight ball, water or another non-alcoholic fill, and enough clear space to throw safely.",
    primaryKeywords: ["beer pong table setup", "beer pong cup arrangement"],
    toc: [],
    sections: [],
    faqs: [],
    relatedSlugs: ["rules", "how-to-play"],
  },
];

```

Tasks 3 and 4 replace the empty `toc`, `sections`, and `faqs` arrays with
complete content. Task 4 adds module-load validation after all five definitions
are complete; production generation is not run before then.

- [ ] **Step 4: Run the focused model tests**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: all model and validation-boundary tests PASS.

- [ ] **Step 5: Commit the model contract**

```bash
git add scripts/content-pages/data.mjs tests/content-pages.test.mjs
git commit -m "test: define content page data contract"
```

---

### Task 2: Build the static page renderer and generation command

**Files:**
- Create: `scripts/content-pages/render.mjs`
- Create: `scripts/generate-content-pages.mjs`
- Modify: `tests/content-pages.test.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: `CONTENT_PAGES`, `validateContentPages`
- Produces: `renderContentPage(page, allPages): string`
- Produces: `generateContentPages({ projectRoot, pages }): Promise<void>`
- Produces command: `npm run generate:content`

- [ ] **Step 1: Add failing renderer tests**

Append:

```js
import { mkdtemp, readFile as readOutput } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  generateContentPages,
  renderContentPage,
} from "../scripts/content-pages/render.mjs";

test("renderer emits canonical metadata, navigation, and shared schemas", () => {
  const page = CONTENT_PAGES[0];
  const html = renderContentPage(page, CONTENT_PAGES);

  assert.match(html, /<!doctype html>/i);
  assert.match(html, new RegExp(`<title>${page.title}</title>`));
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/www\.playbeerpong\.com\/how-to-play\/">/,
  );
  assert.match(html, /href="\/assets\/css\/site\.css/);
  assert.match(html, /href="\/assets\/css\/guides\.css/);
  assert.match(html, /"@type":\s*"Article"/);
  assert.match(html, /"@type":\s*"BreadcrumbList"/);
  assert.match(html, /"@type":\s*"FAQPage"/);
  assert.match(html, /<main id="main-content" class="guide-page">/);
  assert.match(html, /<nav class="guide-toc"/);
  assert.match(html, /<section class="guide-faqs"/);
  assert.match(html, /href="\/#play"/);
});

test("generator writes each route to its directory index", async () => {
  const root = await mkdtemp(join(tmpdir(), "beer-pong-guides-"));
  await generateContentPages({ projectRoot: root, pages: CONTENT_PAGES });

  for (const { slug, h1 } of CONTENT_PAGES) {
    const html = await readOutput(join(root, slug, "index.html"), "utf8");
    assert.match(html, new RegExp(`<h1>${h1}</h1>`));
  }
});
```

- [ ] **Step 2: Run the renderer tests and verify the missing-module failure**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `scripts/content-pages/render.mjs`.

- [ ] **Step 3: Implement rendering as focused functions**

Create `scripts/content-pages/render.mjs` using these responsibilities:

```js
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const ORIGIN = "https://www.playbeerpong.com";

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function pageUrl(slug) {
  return `${ORIGIN}/${slug}/`;
}

function renderPrimaryNav() {
  const links = [
    ["/#play", "Play"],
    ["/how-to-play/", "How to Play"],
    ["/rules/", "Rules"],
    ["/aim-tips/", "Aim Tips"],
    ["/variations/", "Variations"],
    ["/beer-pong-setup/", "Setup"],
  ];
  return links
    .map(([href, label]) => `<a href="${href}">${label}</a>`)
    .join("\n        ");
}

function renderToc(page) {
  return page.toc
    .map(
      ({ id, label }, index) =>
        `<a href="#${escapeHtml(id)}"><span>${String(index + 1).padStart(2, "0")}</span>${escapeHtml(label)}</a>`,
    )
    .join("\n");
}

function renderSections(page) {
  return page.sections
    .map(
      ({ id, heading, html }) => `
        <section id="${escapeHtml(id)}" class="guide-section">
          <h2>${escapeHtml(heading)}</h2>
          ${html}
        </section>`,
    )
    .join("\n");
}

function renderFaqs(page) {
  return page.faqs
    .map(
      ({ question, answer }) => `
        <details>
          <summary>${escapeHtml(question)}</summary>
          <p>${escapeHtml(answer)}</p>
        </details>`,
    )
    .join("\n");
}

function renderRelated(page, allPages) {
  const pageBySlug = new Map(allPages.map((item) => [item.slug, item]));
  return page.relatedSlugs
    .map((slug) => {
      const related = pageBySlug.get(slug);
      return `
        <a class="related-guide" href="/${related.slug}/">
          <span>${escapeHtml(related.eyebrow)}</span>
          <strong>${escapeHtml(related.h1)}</strong>
          <i aria-hidden="true">↗</i>
        </a>`;
    })
    .join("\n");
}

function structuredData(page) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: page.h1,
        description: page.description,
        url: pageUrl(page.slug),
        isPartOf: {
          "@type": "WebSite",
          name: "Beer Pong Game Online",
          url: `${ORIGIN}/`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${ORIGIN}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: page.h1,
            item: pageUrl(page.slug),
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: page.faqs.map(({ question, answer }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: {
            "@type": "Answer",
            text: answer,
          },
        })),
      },
    ],
  }).replaceAll("<", "\\u003c");
}

const GOOGLE_TAG = `<!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-TYTPY8BPVS"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());

    gtag('config', 'G-TYTPY8BPVS');
  </script>`;

const CLARITY_TAG = `<!-- Microsoft Clarity -->
  <script type="text/javascript">
    (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "xr0dksqqen");
  </script>`;

export function renderContentPage(page, allPages) {
  const canonical = pageUrl(page.slug);
  return `<!doctype html>
<html lang="en">
<head>
  ${GOOGLE_TAG}
  ${CLARITY_TAG}
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(page.title)}</title>
  <meta name="description" content="${escapeHtml(page.description)}">
  <link rel="canonical" href="${canonical}">
  <meta name="theme-color" content="#090a09">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(page.title)}">
  <meta property="og:description" content="${escapeHtml(page.description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ORIGIN}/assets/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/css/site.css?v=20260728-1">
  <link rel="stylesheet" href="/assets/css/guides.css?v=20260728-1">
  <script type="application/ld+json">${structuredData(page)}</script>
  <script type="module" src="/assets/js/site.js"></script>
</head>
<body class="content-page">
  <a class="skip-link" href="#main-content">Skip to guide</a>
  <header class="site-header">
    <a class="wordmark" href="/" aria-label="Beer Pong home">
      <span>BEER</span><i aria-hidden="true"></i><span>PONG</span>
    </a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
    <nav id="site-nav" aria-label="Primary">${renderPrimaryNav()}</nav>
  </header>
  <main id="main-content" class="guide-page">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="/">Home</a><span aria-hidden="true">/</span><span>${escapeHtml(page.h1)}</span>
    </nav>
    <header class="guide-hero">
      <p class="eyebrow">${escapeHtml(page.eyebrow)} / ${escapeHtml(page.sectionNumber)}</p>
      <h1>${escapeHtml(page.h1)}</h1>
      <p class="guide-hero__answer">${escapeHtml(page.directAnswer)}</p>
      <a class="guide-play-link" href="/#play">Play Beer Pong now <span aria-hidden="true">↗</span></a>
    </header>
    <div class="guide-layout">
      <nav class="guide-toc" aria-label="On this page">
        <strong>On this page</strong>
        ${renderToc(page)}
      </nav>
      <article class="guide-article">
        ${renderSections(page)}
        <aside class="guide-cta">
          <p class="eyebrow">Put it into practice</p>
          <h2>Ready for another rack?</h2>
          <p>Use the guide while you play, then make one correction after each throw.</p>
          <a href="/#play">Play the free browser game ↗</a>
        </aside>
        <section class="guide-faqs" aria-labelledby="faq-title">
          <p class="eyebrow">Quick answers</p>
          <h2 id="faq-title">Frequently asked questions</h2>
          ${renderFaqs(page)}
        </section>
      </article>
    </div>
    <section class="related-guides" aria-labelledby="related-title">
      <p class="eyebrow">Continue the guide</p>
      <h2 id="related-title">Choose your next move</h2>
      <div>${renderRelated(page, allPages)}</div>
    </section>
  </main>
  <footer>
    <a class="footer-wordmark" href="/">BEER//PONG</a>
    <nav aria-label="Footer">
      <a href="/how-to-play/">Guides</a>
      <a href="/about.html">About</a>
      <a href="/contact.html">Contact</a>
      <a href="/privacy.html">Privacy Policy</a>
      <a href="/terms.html">Terms</a>
    </nav>
    <p>Virtual skill. Real accuracy.</p>
  </footer>
</body>
</html>`;
}

export async function generateContentPages({ projectRoot, pages }) {
  for (const page of pages) {
    const directory = join(projectRoot, page.slug);
    await mkdir(directory, { recursive: true });
    await writeFile(
      join(directory, "index.html"),
      renderContentPage(page, pages),
      "utf8",
    );
  }
}
```

Create the entry point:

```js
import { CONTENT_PAGES, validateContentPages } from "./content-pages/data.mjs";
import { generateContentPages } from "./content-pages/render.mjs";

validateContentPages(CONTENT_PAGES);
await generateContentPages({
  projectRoot: new URL("../", import.meta.url),
  pages: CONTENT_PAGES,
});
```

Add the script:

```json
{
  "scripts": {
    "generate:content": "node scripts/generate-content-pages.mjs"
  }
}
```

Preserve all existing package scripts and dependencies.

- [ ] **Step 4: Run renderer tests**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: all model and renderer tests PASS.

- [ ] **Step 5: Commit the generator**

```bash
git add scripts/content-pages/render.mjs scripts/generate-content-pages.mjs tests/content-pages.test.mjs package.json
git commit -m "feat: add static guide page generator"
```

---

### Task 3: Author the How to Play and Rules guides

**Files:**
- Modify: `scripts/content-pages/data.mjs`
- Modify: `tests/content-pages.test.mjs`

**Interfaces:**
- Consumes: `ContentPage` structure from Task 1
- Produces: complete `how-to-play` and `rules` definitions

- [ ] **Step 1: Add failing intent and content-quality tests**

Append:

```js
function plainText(page) {
  return [
    page.h1,
    page.directAnswer,
    ...page.sections.map(({ heading, html }) => `${heading} ${html}`),
    ...page.faqs.flatMap(({ question, answer }) => [question, answer]),
  ]
    .join(" ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ");
}

function wordCount(value) {
  return value.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length ?? 0;
}

test("How to Play and Rules satisfy their distinct search intents", () => {
  const howTo = CONTENT_PAGES.find(({ slug }) => slug === "how-to-play");
  const rules = CONTENT_PAGES.find(({ slug }) => slug === "rules");

  assert.match(plainText(howTo), /drag.*aim|aim.*drag/i);
  assert.match(plainText(howTo), /hold.*power|power.*release/i);
  assert.match(plainText(howTo), /desktop/i);
  assert.match(plainText(howTo), /mobile|landscape/i);
  assert.match(plainText(howTo), /practice routine/i);

  assert.match(plainText(rules), /browser game/i);
  assert.match(plainText(rules), /house rules/i);
  assert.match(plainText(rules), /bounce/i);
  assert.match(plainText(rules), /re-rack/i);
  assert.match(plainText(rules), /redemption/i);
  assert.match(
    rules.sections.map(({ html }) => html).join(" "),
    /<table[\s\S]*Turn order[\s\S]*Bounce shots[\s\S]*Re-racks[\s\S]*Redemption/i,
  );

  for (const page of [howTo, rules]) {
    const count = wordCount(plainText(page));
    assert.ok(count >= 800 && count <= 1200, `${page.slug} has ${count} words`);
  }
});
```

- [ ] **Step 2: Run and verify missing-content failures**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: FAIL because `sections`, `toc`, and `faqs` for both pages are empty.

- [ ] **Step 3: Write the complete How to Play page definition**

Use these exact section IDs and responsibilities:

```js
toc: [
  { id: "controls", label: "Learn the controls" },
  { id: "throw", label: "Make your first throw" },
  { id: "read-the-result", label: "Read every result" },
  { id: "clear-the-rack", label: "Clear the rack" },
  { id: "practice-routine", label: "Use a practice routine" },
  { id: "browser-vs-table", label: "Browser vs. table play" },
],
faqs: [
  {
    question: "How do you throw the ball in the online Beer Pong game?",
    answer: "Drag to set the aiming direction, hold the power control or Space key to charge the throw, then release. On a phone, rotate to landscape before aiming.",
  },
  {
    question: "What is the goal of Beer Pong online?",
    answer: "The goal is to land the ball in every remaining cup and clear the ten-cup rack while keeping your throw count as low and your accuracy as high as you can.",
  },
  {
    question: "Can you play this Beer Pong game on mobile?",
    answer: "Yes. Open the game in a supported mobile browser, rotate the device to landscape, drag to aim, and use the on-screen power control to throw.",
  },
  {
    question: "Why do my shots keep landing short?",
    answer: "Keep the same aiming line and add a small amount of power on the next throw. Changing direction and power together makes the result harder to diagnose.",
  },
  {
    question: "Do I need to download Beer Pong?",
    answer: "No. The game runs directly in a supported browser, so you can start a rack without installing an app or creating an account.",
  },
],
```

Add one `sections` entry for every table-of-contents ID, in the same order:

- `controls`, heading `How to Play Beer Pong Online: Learn the Controls`,
  contains 150–190 words explaining desktop drag plus Space/hold, mobile
  landscape plus deliberate touch, and a `.step-list` ordered list named Aim,
  Charge, Release, Review.
- `throw`, heading `Make Your First Throw`, contains 130–170 words covering a
  central target, line, arc, power, release, and why the first throw is a
  reference rather than a test.
- `read-the-result`, heading `Turn Each Miss Into Information`, contains
  130–170 words distinguishing short, long, left/right, rim, and clean-entry
  outcomes and instructs the player to change one variable at a time.
- `clear-the-rack`, heading `Understand the Goal and Clear the Rack`, contains
  120–150 words explaining ten cups, made-shot recognition, cups left, throws,
  accuracy, changing target gaps, and the rack-cleared result.
- `practice-routine`, heading `A Simple Beer Pong Practice Routine`, contains
  130–170 words and an ordered routine of three center shots, three same-line
  power corrections, three side-cup attempts, then one full rack.
- `browser-vs-table`, heading `How Browser Play Differs From Table Beer Pong`,
  contains 100–140 words distinguishing single-player physics and automatic
  scoring from teams, turn order, ball retrieval, and agreed house rules.

All `html` values must be complete semantic HTML strings in a direct
instructional voice.

- [ ] **Step 4: Write the complete Rules page definition**

Use:

```js
toc: [
  { id: "browser-rules", label: "Browser game rules" },
  { id: "common-table-rules", label: "Common table rules" },
  { id: "rule-comparison", label: "Compare rule choices" },
  { id: "house-rules", label: "Agree on house rules" },
  { id: "winning", label: "Finish the game" },
],
```

The sections must include:

- `browser-rules`: single-player turns, ten cups, legal made shot, automatic cup
  removal, displayed throws/accuracy, and rack completion.
- `common-table-rules`: a carefully labeled common baseline for teams,
  alternating turns, one made cup removed, and empty rack as the basic win
  condition.
- `rule-comparison`: a responsive `<div class="guide-table-wrap"><table>` with
  rows in this exact order: `Turn order`, `Bounce shots`, `Re-racks`,
  `Redemption`, `Win condition`. Columns are `Rule point`, `Browser game`,
  `Common table approach`, and `Decide before play`.
- `house-rules`: explain that bounce value, re-rack timing, same-cup shots,
  elbows, rollbacks, and redemption are optional agreements rather than
  universal facts.
- `winning`: distinguish browser rack completion from the agreed table-game
  ending and include a responsible-play callout.

Use these FAQ topics and concise answers: number of cups, whether bounce shots
count as two, what a re-rack is, whether redemption is required, and whether
Beer Pong requires alcohol. The final answer must say it does not and suggest
water or another non-alcoholic option.

- [ ] **Step 5: Run content tests**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: all tests currently defined in `tests/content-pages.test.mjs` PASS.

- [ ] **Step 6: Commit both guides**

```bash
git add scripts/content-pages/data.mjs tests/content-pages.test.mjs
git commit -m "feat: author Beer Pong play and rules guides"
```

---

### Task 4: Author Aim Tips, Variations, and Setup guides

**Files:**
- Modify: `scripts/content-pages/data.mjs`
- Modify: `tests/content-pages.test.mjs`

**Interfaces:**
- Consumes: `ContentPage` structure from Task 1
- Produces: complete `aim-tips`, `variations`, and `beer-pong-setup` definitions
- Restores: `validateContentPages(CONTENT_PAGES)` at module load

- [ ] **Step 1: Add failing page-specific tests**

Append:

```js
test("specialist guides contain their required teaching modules", () => {
  const aim = CONTENT_PAGES.find(({ slug }) => slug === "aim-tips");
  const variations = CONTENT_PAGES.find(({ slug }) => slug === "variations");
  const setup = CONTENT_PAGES.find(({ slug }) => slug === "beer-pong-setup");

  assert.match(plainText(aim), /line/i);
  assert.match(plainText(aim), /arc/i);
  assert.match(plainText(aim), /power/i);
  assert.match(plainText(aim), /one variable at a time/i);
  assert.match(plainText(aim), /short|long/i);

  for (const mode of [
    /solo rack/i,
    /speed round/i,
    /accuracy challenge/i,
    /limited.throw/i,
    /trick shot/i,
    /pass.and.play/i,
  ]) {
    assert.match(plainText(variations), mode);
  }
  assert.match(plainText(variations), /does not require alcohol/i);

  const setupHtml = setup.sections.map(({ html }) => html).join(" ");
  assert.match(setupHtml, /class="cup-rack"/);
  assert.equal((setupHtml.match(/class="cup-rack__cup"/g) ?? []).length, 10);
  assert.match(plainText(setup), /four-row triangle/i);
  assert.match(plainText(setup), /water|non-alcoholic/i);
  assert.match(plainText(setup), /stable/i);
  assert.match(plainText(setup), /clean/i);

  for (const page of [aim, variations, setup]) {
    const count = wordCount(plainText(page));
    assert.ok(count >= 800 && count <= 1200, `${page.slug} has ${count} words`);
  }
});
```

- [ ] **Step 2: Run and verify failures**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: FAIL because the three specialist pages have empty content arrays.

- [ ] **Step 3: Write Aim Tips**

Use section IDs and labels:

```js
toc: [
  { id: "repeatable-setup", label: "Build a repeatable setup" },
  { id: "line-arc-power", label: "Control line, arc, and power" },
  { id: "read-misses", label: "Read short, long, and side misses" },
  { id: "target-order", label: "Choose a target order" },
  { id: "practice-drill", label: "Run an accuracy drill" },
],
```

Write 800–1,200 total words. Include one three-column diagnostic table with
`Result`, `Keep`, and `Change` columns for short, long, left, right, front-rim,
and back-rim outcomes. Include a five-step accuracy drill and a callout that
requires changing one variable at a time. FAQs must cover the best first target,
how much power to use, high versus flat arc, fixing side misses, and whether
tips transfer to a physical table.

- [ ] **Step 4: Write Variations**

Use:

```js
toc: [
  { id: "choose-a-mode", label: "Choose a game mode" },
  { id: "solo-modes", label: "Try solo challenges" },
  { id: "speed-and-limits", label: "Add speed or throw limits" },
  { id: "trick-shots", label: "Build a trick-shot round" },
  { id: "pass-and-play", label: "Play friendly competition" },
],
```

Define six numbered `.mode-card` blocks: Solo Rack, Speed Round, Accuracy
Challenge, Limited-Throw Challenge, Trick-Shot Round, and Pass-and-Play. Every
card must include `Goal`, `How to score`, and `Best for`. Explain how to use the
existing game statistics without claiming that the game automatically supports
custom mode logic. FAQs cover best solo mode, two-player use, fair speed
scoring, beginner variation, and alcohol-free play.

- [ ] **Step 5: Write Setup and its ten-cup diagram**

Use:

```js
toc: [
  { id: "equipment", label: "Choose simple equipment" },
  { id: "cup-arrangement", label: "Arrange the ten cups" },
  { id: "table-space", label: "Prepare the table space" },
  { id: "fill-and-clean", label: "Fill and clean safely" },
  { id: "browser-setup", label: "Skip setup in the browser" },
],
```

The `cup-arrangement` HTML must contain:

```html
<figure class="cup-rack-figure">
  <div class="cup-rack" role="img" aria-label="Ten cups in four rows: one, two, three, and four">
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
    <span class="cup-rack__cup"></span>
  </div>
  <figcaption>Point the single-cup end toward the center of the table.</figcaption>
</figure>
```

Explain a tight 1–2–3–4 triangle, stable clear space, consistent equipment,
water or non-alcoholic fill, separate drinking cups, spill cleanup, and the
zero-equipment browser alternative. Avoid claiming one official table length.
FAQs cover cup count, triangle direction, fill choice, table requirement, and
browser equipment.

- [ ] **Step 6: Restore model validation and run all content tests**

Ensure `data.mjs` ends with:

```js
validateContentPages(CONTENT_PAGES);
```

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: all tests in `tests/content-pages.test.mjs` PASS.

- [ ] **Step 7: Generate all five route files**

Run:

```bash
npm run generate:content
```

Expected: command exits 0 and writes five route `index.html` files.

- [ ] **Step 8: Commit specialist content and generated pages**

```bash
git add scripts/content-pages/data.mjs tests/content-pages.test.mjs how-to-play rules aim-tips variations beer-pong-setup
git commit -m "feat: add Beer Pong specialist guide content"
```

---

### Task 5: Style the content-page system and preserve progressive enhancement

**Files:**
- Create: `assets/css/guides.css`
- Modify: `assets/js/site.js`
- Modify: `tests/content-pages.test.mjs`

**Interfaces:**
- Consumes: classes emitted by `renderContentPage`
- Produces: responsive desktop/mobile guide layout
- Preserves: `setupMenu(button, nav)` behavior on homepage and guide pages

- [ ] **Step 1: Add failing structure and CSS tests**

Append:

```js
test("guide stylesheet provides the approved responsive modules", async () => {
  const css = await readFile(
    new URL("../assets/css/guides.css", import.meta.url),
    "utf8",
  );

  for (const selector of [
    ".guide-hero",
    ".guide-layout",
    ".guide-toc",
    ".guide-section",
    ".step-list",
    ".guide-table-wrap",
    ".mode-card",
    ".cup-rack",
    ".guide-faqs",
    ".related-guides",
  ]) {
    assert.match(css, new RegExp(selector.replace(".", "\\.")));
  }
  assert.match(css, /position:\s*sticky/);
  assert.match(css, /overflow-x:\s*auto/);
  assert.match(css, /@media \(max-width:\s*760px\)/);
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
});

test("site script initializes safely on a guide page without game elements", async () => {
  const script = await readFile(
    new URL("../assets/js/site.js", import.meta.url),
    "utf8",
  );
  assert.match(script, /setupMenu/);
  assert.match(script, /setupGameShell/);
  assert.match(script, /if \(\s*!shell/);
});
```

- [ ] **Step 2: Run and verify the stylesheet failure**

Run:

```bash
node --test tests/content-pages.test.mjs
```

Expected: FAIL with `ENOENT` for `assets/css/guides.css`.

- [ ] **Step 3: Implement the guide stylesheet**

Create a complete stylesheet with these required layout decisions:

```css
.content-page {
  background:
    radial-gradient(circle at 82% 8rem, rgb(255 79 40 / 0.1), transparent 26rem),
    repeating-linear-gradient(0deg, transparent 0 6px, rgb(255 79 40 / 0.018) 7px),
    var(--ink);
}

.guide-page {
  padding-bottom: 7rem;
}

.breadcrumbs {
  padding-top: 1.6rem;
  display: flex;
  gap: 0.65rem;
  color: var(--muted);
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.breadcrumbs a {
  color: var(--paper);
  text-decoration: none;
}

.guide-hero {
  max-width: 68rem;
  padding: clamp(4rem, 9vw, 8rem) 0 clamp(4rem, 8vw, 7rem);
}

.guide-hero h1 {
  max-width: 12ch;
  margin: 0.7rem 0 1.7rem;
  font: 900 clamp(4.4rem, 11vw, 9rem) / 0.83 var(--display);
  letter-spacing: -0.065em;
  text-transform: uppercase;
}

.guide-hero__answer {
  max-width: 48rem;
  color: var(--paper-dim);
  font-size: clamp(1.08rem, 2.1vw, 1.45rem);
  line-height: 1.55;
}

.guide-play-link {
  min-height: 44px;
  margin-top: 1.5rem;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  color: var(--hot-bright);
  font-size: 0.75rem;
  font-weight: 900;
  letter-spacing: 0.1em;
  text-decoration: none;
  text-transform: uppercase;
}

.guide-layout {
  display: grid;
  grid-template-columns: minmax(12rem, 0.28fr) minmax(0, 1fr);
  gap: clamp(3rem, 8vw, 8rem);
  align-items: start;
  border-top: 1px solid var(--line);
}

.guide-toc {
  position: sticky;
  top: 1.5rem;
  padding-top: 2rem;
  display: grid;
}

.guide-toc > strong {
  margin-bottom: 1rem;
  color: var(--paper);
  font: 900 0.75rem/1 var(--body);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.guide-toc a {
  min-height: 44px;
  display: grid;
  grid-template-columns: 2.2rem 1fr;
  align-items: center;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: 0.76rem;
  text-decoration: none;
}

.guide-toc a span {
  color: var(--hot);
  font-family: var(--display);
  font-weight: 900;
}

.guide-article {
  min-width: 0;
}

.guide-section {
  padding: clamp(3rem, 6vw, 5.5rem) 0;
  border-top: 1px solid var(--line);
}

.guide-section:first-child {
  border-top: 0;
}

.guide-section h2,
.guide-faqs h2,
.related-guides h2,
.guide-cta h2 {
  max-width: 18ch;
  margin: 0 0 1.5rem;
  font: 900 clamp(2.5rem, 5vw, 4.5rem) / 0.92 var(--display);
  letter-spacing: -0.04em;
  text-transform: uppercase;
}

.guide-section h3 {
  margin: 2.5rem 0 0.7rem;
  color: var(--gold);
  font: 900 1.25rem/1.1 var(--display);
  text-transform: uppercase;
}

.guide-section p,
.guide-section li,
.guide-faqs p,
.guide-cta p {
  color: var(--paper-dim);
  font-size: 1.02rem;
  line-height: 1.8;
}

.step-list {
  margin: 2rem 0 0;
  padding: 0;
  display: grid;
  gap: 1px;
  list-style: none;
  counter-reset: steps;
  background: var(--line);
}

.step-list li {
  padding: 1.2rem;
  display: grid;
  grid-template-columns: 2.8rem 1fr;
  gap: 1rem;
  background: var(--panel);
  counter-increment: steps;
}

.step-list li::before {
  content: counter(steps, decimal-leading-zero);
  color: var(--hot);
  font: 900 1.5rem/1 var(--display);
}

.guide-table-wrap {
  margin-top: 2rem;
  overflow-x: auto;
  border: 1px solid var(--line);
}

.guide-table-wrap table {
  width: 100%;
  min-width: 44rem;
  border-collapse: collapse;
}

.guide-table-wrap th,
.guide-table-wrap td {
  padding: 1rem;
  color: var(--paper-dim);
  border: 1px solid var(--line);
  line-height: 1.55;
  text-align: left;
  vertical-align: top;
}

.guide-table-wrap th {
  color: var(--gold);
  background: var(--panel-warm);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.mode-card {
  margin-top: 1px;
  padding: 1.5rem;
  background: linear-gradient(145deg, var(--panel), var(--panel-warm));
  border-left: 2px solid var(--hot);
}

.cup-rack-figure {
  margin: 2rem 0;
  padding: 2rem;
  background: var(--panel);
  border: 1px solid var(--line-hot);
  text-align: center;
}

.cup-rack {
  width: min(100%, 24rem);
  margin-inline: auto;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  grid-template-areas:
    ". . . a . . ."
    ". . b . c . ."
    ". d . e . f ."
    "g . h . i . j";
  gap: 0.55rem 0;
}

.cup-rack__cup {
  width: 3rem;
  aspect-ratio: 1;
  justify-self: center;
  border: 3px solid var(--hot-bright);
  border-radius: 50%;
  background: radial-gradient(circle, #24100c 38%, var(--hot) 42% 63%, #8f2615 64%);
  box-shadow: 0 0 1.2rem rgb(255 79 40 / 0.16);
}

.cup-rack__cup:nth-child(1) { grid-area: a; }
.cup-rack__cup:nth-child(2) { grid-area: b; }
.cup-rack__cup:nth-child(3) { grid-area: c; }
.cup-rack__cup:nth-child(4) { grid-area: d; }
.cup-rack__cup:nth-child(5) { grid-area: e; }
.cup-rack__cup:nth-child(6) { grid-area: f; }
.cup-rack__cup:nth-child(7) { grid-area: g; }
.cup-rack__cup:nth-child(8) { grid-area: h; }
.cup-rack__cup:nth-child(9) { grid-area: i; }
.cup-rack__cup:nth-child(10) { grid-area: j; }

.guide-cta,
.guide-faqs,
.related-guides {
  padding: clamp(3rem, 6vw, 5.5rem) 0;
  border-top: 1px solid var(--line);
}

.guide-cta {
  padding-inline: clamp(1.4rem, 4vw, 3rem);
  background: linear-gradient(120deg, rgb(255 79 40 / 0.14), transparent 72%);
  border: 1px solid var(--line-hot);
}

.guide-cta a {
  color: var(--hot-bright);
  font-weight: 900;
}

.guide-faqs details {
  border-top: 1px solid var(--line);
}

.guide-faqs summary {
  min-height: 4.2rem;
  display: flex;
  align-items: center;
  color: var(--paper);
  cursor: pointer;
  font-weight: 800;
}

.related-guides > div {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
}

.related-guide {
  min-height: 12rem;
  padding: 1.4rem;
  display: grid;
  grid-template-rows: auto 1fr auto;
  color: var(--paper);
  background: var(--panel);
  text-decoration: none;
}

.related-guide span {
  color: var(--hot);
  font-size: 0.67rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.related-guide strong {
  align-self: center;
  font: 900 2rem/0.95 var(--display);
  text-transform: uppercase;
}

.related-guide i {
  color: var(--gold);
  font-style: normal;
}

@media (max-width: 760px) {
  .guide-layout {
    display: block;
  }

  .guide-toc {
    position: static;
    margin-inline: calc(50% - 50vw);
    padding: 0.8rem max(0.75rem, calc(50vw - 50%));
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
    background: #0c0d0c;
    border-block: 1px solid var(--line);
  }

  .guide-toc > strong {
    display: none;
  }

  .guide-toc a {
    min-width: max-content;
    padding: 0 0.8rem;
    border: 1px solid var(--line);
  }

  .related-guides > div {
    grid-template-columns: 1fr;
  }

  .cup-rack-figure {
    padding-inline: 0.75rem;
  }

  .cup-rack__cup {
    width: clamp(2rem, 11vw, 3rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .guide-hero,
  .guide-section {
    animation: none;
  }
}
```

Refine spacing and focus/hover states while retaining these exact module
boundaries and responsive behaviors.

- [ ] **Step 4: Confirm `site.js` remains page-safe**

The existing `setupGameShell` already exits when game elements are absent.
Retain that guard. Do not add a second guide-only bundle. If guide-page menu
testing exposes an exception, update `initialize()` only by passing nullable
queries through the existing guarded functions.

- [ ] **Step 5: Run tests and regenerate**

Run:

```bash
npm run generate:content
node --test tests/content-pages.test.mjs
```

Expected: generation exits 0 and all content-page tests PASS.

- [ ] **Step 6: Commit styles and any safe initialization adjustment**

```bash
git add assets/css/guides.css assets/js/site.js tests/content-pages.test.mjs how-to-play rules aim-tips variations beer-pong-setup
git commit -m "feat: style responsive Beer Pong guides"
```

---

### Task 6: Add the homepage guide hub and reduce duplicate guide copy

**Files:**
- Modify: `index.html`
- Modify: `assets/css/site.css`
- Modify: `tests/content.test.mjs`

**Interfaces:**
- Produces: five crawlable homepage guide links
- Preserves: homepage order of game, H1, ad slot, more-games section, guide hub, footer

- [ ] **Step 1: Add failing homepage guide-hub tests**

Add:

```js
test("homepage exposes the five-guide content hub", async () => {
  const html = await read("index.html");
  const links = [
    ["/how-to-play/", "How to Play"],
    ["/rules/", "Rules"],
    ["/aim-tips/", "Aim Tips"],
    ["/variations/", "Variations"],
    ["/beer-pong-setup/", "Setup"],
  ];

  assert.match(html, /<section class="guide-hub"[^>]+aria-labelledby="guide-hub-title"/);
  for (const [href, label] of links) {
    assert.match(html, new RegExp(`href="${href}"[\\s\\S]*${label}`));
  }

  const homepageGuide = html.match(
    /<article id="how-to-play"[^>]*>([\s\S]*?)<\/article>/,
  )?.[1] ?? "";
  const words = homepageGuide
    .replace(/<[^>]+>/g, " ")
    .match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? [];
  assert.ok(words.length >= 180 && words.length <= 320, `summary has ${words.length} words`);
  assert.match(homepageGuide, /href="\/how-to-play\/"/);
});
```

Update the existing page-order test to expect `class="guide-hub"` after
`id="more-games"` and before the short `id="how-to-play"` summary.

- [ ] **Step 2: Run and verify the guide-hub failure**

Run:

```bash
node --test tests/content.test.mjs
```

Expected: FAIL because `index.html` has no `.guide-hub` and its guide still has
600–700 words.

- [ ] **Step 3: Add the guide hub**

Insert after the More Games section:

```html
<section class="guide-hub" aria-labelledby="guide-hub-title">
  <header class="section-heading">
    <div>
      <p class="eyebrow">Field manual / 05 guides</p>
      <h2 id="guide-hub-title">Learn the table</h2>
    </div>
    <p>Start with the controls, sharpen your aim, then choose the rules and setup that fit your next round.</p>
  </header>
  <div class="guide-hub__grid">
    <a class="guide-hub__card guide-hub__card--lead" href="/how-to-play/">
      <span>01 / Start here</span>
      <strong>How to Play</strong>
      <p>Learn the controls, make a clean first throw, and clear the rack.</p>
      <i aria-hidden="true">Read guide ↗</i>
    </a>
    <a class="guide-hub__card" href="/rules/">
      <span>02 / Rule book</span>
      <strong>Rules</strong>
      <p>Separate browser rules, common table play, and optional house rules.</p>
      <i aria-hidden="true">Read guide ↗</i>
    </a>
    <a class="guide-hub__card" href="/aim-tips/">
      <span>03 / Accuracy lab</span>
      <strong>Aim Tips</strong>
      <p>Control line, arc, and power with smaller corrections.</p>
      <i aria-hidden="true">Read guide ↗</i>
    </a>
    <a class="guide-hub__card" href="/variations/">
      <span>04 / Game modes</span>
      <strong>Variations</strong>
      <p>Try solo, speed, accuracy, and trick-shot challenges.</p>
      <i aria-hidden="true">Read guide ↗</i>
    </a>
    <a class="guide-hub__card" href="/beer-pong-setup/">
      <span>05 / Table setup</span>
      <strong>Setup</strong>
      <p>Arrange ten cups and prepare a clear, stable playing space.</p>
      <i aria-hidden="true">Read guide ↗</i>
    </a>
  </div>
</section>
```

- [ ] **Step 4: Replace the long homepage guide with an original summary**

Keep `id="how-to-play"` for old anchors. Replace its body with 180–320 words
that directly explains the current browser controls, the clear-the-rack goal,
and the one-variable correction principle. End with:

```html
<p><a class="text-link" href="/how-to-play/">Read the complete How to Play Beer Pong guide ↗</a></p>
```

Remove the homepage FAQ markup and `FAQPage` JSON-LD because the full,
page-specific FAQs now live on the guide pages. Retain the homepage `VideoGame`
structured data.

- [ ] **Step 5: Style the hub in `site.css`**

Add `.guide-hub`, `.guide-hub__grid`, and `.guide-hub__card` rules. Use a
five-column asymmetrical desktop grid in which the lead card spans two columns,
collapse to two columns below 900px, and one column below 480px. Preserve the
site palette, minimum 44px interactive targets, and visible focus behavior.

- [ ] **Step 6: Run homepage and content-page tests**

Run:

```bash
node --test tests/content.test.mjs tests/content-pages.test.mjs
```

Expected: both test files PASS.

- [ ] **Step 7: Commit the homepage cluster entry**

```bash
git add index.html assets/css/site.css tests/content.test.mjs
git commit -m "feat: add homepage Beer Pong guide hub"
```

---

### Task 7: Wire generation into the production build and sitemap

**Files:**
- Modify: `package.json`
- Modify: `scripts/build-site.mjs`
- Modify: `sitemap.xml`
- Modify: `STRUCTURE.md`
- Modify: `tests/content.test.mjs`

**Interfaces:**
- Consumes: five generated route directories
- Produces: matching route directories under `dist/client`
- Produces: sitemap with ten canonical URLs

- [ ] **Step 1: Add failing production-build and sitemap tests**

Update sitemap expectations:

```js
const canonicalUrls = [
  `${origin}/`,
  `${origin}/how-to-play/`,
  `${origin}/rules/`,
  `${origin}/aim-tips/`,
  `${origin}/variations/`,
  `${origin}/beer-pong-setup/`,
  `${origin}/about.html`,
  `${origin}/contact.html`,
  `${origin}/privacy.html`,
  `${origin}/terms.html`,
];
```

Add:

```js
test("production build copies every clean guide route", async () => {
  const buildScript = await read("scripts/build-site.mjs");
  for (const route of [
    "how-to-play",
    "rules",
    "aim-tips",
    "variations",
    "beer-pong-setup",
  ]) {
    assert.match(buildScript, new RegExp(`"${route}"`));
  }
});
```

- [ ] **Step 2: Run and verify failures**

Run:

```bash
node --test tests/content.test.mjs
```

Expected: FAIL because the sitemap and build script do not include new routes.

- [ ] **Step 3: Make the build generate and copy routes**

Change the package build command to:

```json
"build": "npm run build:game && npm run generate:content && node scripts/build-site.mjs"
```

In `scripts/build-site.mjs`, add:

```js
const routeDirectories = [
  "how-to-play",
  "rules",
  "aim-tips",
  "variations",
  "beer-pong-setup",
];
```

Then extend `copyStaticSite()`:

```js
for (const directory of routeDirectories) {
  await cp(
    new URL(`${directory}/`, projectRoot),
    new URL(`${directory}/`, clientDirectory),
    { recursive: true },
  );
}
```

- [ ] **Step 4: Update sitemap and structure documentation**

Place the five guide URLs after the homepage and before support pages. Keep
`lastmod`, `priority`, and `changefreq` omitted. Update `STRUCTURE.md` to list
ten submitted URLs and explain that guide routes use directory indexes.

- [ ] **Step 5: Run the production build**

Run:

```bash
npm run build
```

Expected: exit 0; `dist/client/<slug>/index.html` exists for every guide.

- [ ] **Step 6: Run the full test suite**

Run:

```bash
npm test
```

Expected: all tests PASS with zero failures.

- [ ] **Step 7: Commit build and sitemap integration**

```bash
git add package.json scripts/build-site.mjs sitemap.xml STRUCTURE.md tests/content.test.mjs
git commit -m "build: publish clean Beer Pong guide routes"
```

---

### Task 8: Verify rendered pages and finish quality checks

**Files:**
- Modify only if verification finds a concrete defect:
  - `assets/css/guides.css`
  - `assets/css/site.css`
  - `assets/js/site.js`
  - `scripts/content-pages/data.mjs`
  - `scripts/content-pages/render.mjs`
  - generated route `index.html` files
  - related tests

**Interfaces:**
- Consumes: production output under `dist/client`
- Produces: verified desktop and mobile pages with no broken internal links or layout overflow

- [ ] **Step 1: Start a static preview**

Run:

```bash
npx --yes serve dist/client
```

Expected: the command prints a local preview URL. Keep it running for browser
inspection.

- [ ] **Step 2: Inspect the homepage at desktop and phone widths**

At 1440×900 verify:

- Game remains first.
- Five guide cards appear after More Games.
- Lead card has visual priority.
- No copied long FAQ block remains.

At 390×844 verify:

- Menu opens, closes after link selection, and exposes all six primary links.
- Guide hub is one column.
- No horizontal page overflow.

- [ ] **Step 3: Inspect `/how-to-play/`**

At desktop verify the sticky table of contents, direct answer, step list, CTA,
FAQs, and related guides. At phone width verify the table of contents becomes a
horizontally scrollable navigator and every link is reachable by keyboard.

- [ ] **Step 4: Inspect `/beer-pong-setup/`**

At desktop and phone widths verify exactly ten visible cups in a 1–2–3–4 rack,
readable figcaption, no diagram overflow, and a working link back to the game.

- [ ] **Step 5: Validate source-level SEO and local links**

Run:

```bash
node --test tests/content-pages.test.mjs tests/content.test.mjs
rg -n "TBD|TODO|PLACEHOLDER|href=\"[^\"]*index\\.html\"" how-to-play rules aim-tips variations beer-pong-setup index.html
```

Expected: tests PASS and `rg` returns no unfinished copy or internal guide
`index.html` links.

- [ ] **Step 6: Rebuild after any fixes**

If verification required changes, regenerate and rebuild:

```bash
npm run generate:content
npm run build
npm test
```

Expected: every command exits 0 and all tests PASS.

- [ ] **Step 7: Commit verification fixes if needed**

Only if files changed:

```bash
git add assets/css/guides.css assets/css/site.css assets/js/site.js scripts/content-pages scripts/generate-content-pages.mjs index.html how-to-play rules aim-tips variations beer-pong-setup tests
git commit -m "fix: polish Beer Pong guide presentation"
```
