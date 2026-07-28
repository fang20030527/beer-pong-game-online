import assert from "node:assert/strict";
import { access, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  CONTENT_PAGES,
  validateContentPages,
} from "../scripts/content-pages/data.mjs";
import {
  generateContentPages,
  renderContentPage,
} from "../scripts/content-pages/render.mjs";

const EXPECTED_SLUGS = [
  "how-to-play",
  "rules",
  "aim-tips",
  "variations",
  "beer-pong-setup",
];

const stripMarkup = (value) => value
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&(?:[a-z]+|#\d+);/gi, " ");

const pageText = (page) => stripMarkup([
  page.h1,
  page.directAnswer,
  ...page.sections.map(({ heading, html }) => `${heading} ${html}`),
  ...page.faqs.flatMap(({ question, answer }) => [question, answer]),
].join(" "));

const wordCount = (value) =>
  value.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length ?? 0;

test("content model defines the five approved directory routes", () => {
  assert.deepEqual(CONTENT_PAGES.map(({ slug }) => slug), EXPECTED_SLUGS);
  assert.doesNotThrow(() => validateContentPages(CONTENT_PAGES));
});

test("every guide has unique complete metadata and content modules", () => {
  assert.equal(new Set(CONTENT_PAGES.map(({ title }) => title)).size, 5);
  assert.equal(new Set(CONTENT_PAGES.map(({ description }) => description)).size, 5);
  assert.equal(new Set(CONTENT_PAGES.map(({ h1 }) => h1)).size, 5);

  for (const page of CONTENT_PAGES) {
    assert.match(page.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(page.title.length >= 35 && page.title.length <= 65);
    assert.ok(page.description.length >= 120 && page.description.length <= 165);
    assert.ok(page.directAnswer.length >= 90);
    assert.ok(page.sections.length >= 4);
    assert.equal(page.toc.length, page.sections.length);
    assert.deepEqual(
      page.toc.map(({ id }) => id),
      page.sections.map(({ id }) => id),
    );
    assert.ok(page.faqs.length >= 4 && page.faqs.length <= 5);
    assert.ok(page.relatedSlugs.length >= 2 && page.relatedSlugs.length <= 3);

    const count = wordCount(pageText(page));
    assert.ok(count >= 800 && count <= 1200, `${page.slug} has ${count} words`);
  }
});

test("each guide satisfies its distinct search intent", () => {
  const bySlug = new Map(CONTENT_PAGES.map((page) => [page.slug, page]));
  const howTo = pageText(bySlug.get("how-to-play"));
  const rules = pageText(bySlug.get("rules"));
  const aim = pageText(bySlug.get("aim-tips"));
  const variations = pageText(bySlug.get("variations"));
  const setup = bySlug.get("beer-pong-setup");
  const setupHtml = setup.sections.map(({ html }) => html).join(" ");

  assert.match(howTo, /drag.*aim|aim.*drag/i);
  assert.match(howTo, /hold.*power|power.*release/i);
  assert.match(howTo, /desktop/i);
  assert.match(howTo, /mobile|landscape/i);
  assert.match(howTo, /practice routine/i);

  assert.match(rules, /browser game/i);
  assert.match(rules, /house rules/i);
  assert.match(rules, /bounce/i);
  assert.match(rules, /re-rack/i);
  assert.match(rules, /redemption/i);
  assert.match(
    bySlug.get("rules").sections.map(({ html }) => html).join(" "),
    /<table[\s\S]*Turn order[\s\S]*Bounce shots[\s\S]*Re-racks[\s\S]*Redemption/i,
  );

  assert.match(aim, /line/i);
  assert.match(aim, /arc/i);
  assert.match(aim, /power/i);
  assert.match(aim, /one variable at a time/i);
  assert.match(aim, /short|long/i);

  for (const mode of [
    /solo rack/i,
    /speed round/i,
    /accuracy challenge/i,
    /limited.throw/i,
    /trick.shot/i,
    /pass.and.play/i,
  ]) {
    assert.match(variations, mode);
  }
  assert.match(variations, /does not require alcohol/i);

  assert.match(setupHtml, /class="cup-rack"/);
  assert.equal((setupHtml.match(/class="cup-rack__cup"/g) ?? []).length, 10);
  assert.match(pageText(setup), /four-row triangle/i);
  assert.match(pageText(setup), /water|non-alcoholic/i);
  assert.match(pageText(setup), /stable/i);
  assert.match(pageText(setup), /clean/i);
});

test("renderer emits canonical metadata, navigation, and valid shared schemas", () => {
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
  assert.match(html, /<main id="main-content" class="guide-page">/);
  assert.match(html, /<nav class="guide-toc"/);
  assert.match(html, /<section class="guide-faqs"/);
  assert.match(html, /href="\/#play"/);

  const json = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  )?.[1];
  const graph = JSON.parse(json)["@graph"];
  assert.deepEqual(
    graph.map((item) => item["@type"]),
    ["Article", "BreadcrumbList", "FAQPage"],
  );
  assert.deepEqual(
    graph[2].mainEntity.map(({ name }) => name),
    page.faqs.map(({ question }) => question),
  );
  assert.deepEqual(
    graph[2].mainEntity.map(({ acceptedAnswer }) => acceptedAnswer.text),
    page.faqs.map(({ answer }) => answer),
  );
});

test("generator writes each route to its directory index", async () => {
  const root = await mkdtemp(join(tmpdir(), "beer-pong-guides-"));
  await generateContentPages({ projectRoot: root, pages: CONTENT_PAGES });

  for (const { slug, h1 } of CONTENT_PAGES) {
    const html = await readFile(join(root, slug, "index.html"), "utf8");
    assert.match(html, new RegExp(`<h1>${h1}</h1>`));
  }
});

test("every generated root-relative link resolves locally", async () => {
  const projectRoot = new URL("../", import.meta.url);

  for (const { slug } of CONTENT_PAGES) {
    const html = await readFile(new URL(`../${slug}/index.html`, import.meta.url), "utf8");
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((href) => href.startsWith("/"));

    for (const href of hrefs) {
      const pathname = new URL(href, "https://www.playbeerpong.com").pathname;
      const localPath = pathname === "/"
        ? "index.html"
        : pathname.endsWith("/")
          ? `${pathname.slice(1)}index.html`
          : pathname.slice(1);
      await assert.doesNotReject(
        access(new URL(localPath, projectRoot)),
        `${slug} has a broken link to ${href}`,
      );
    }
  }
});

test("guide stylesheet provides responsive content modules", async () => {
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
