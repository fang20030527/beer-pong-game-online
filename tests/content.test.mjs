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

  assert.match(html, /<iframe[^>]+title="Beer Pong browser game"/s);
  assert.match(
    html,
    /https:\/\/www\.miniplay\.com\/embed\/beer-pong/,
  );
  assert.match(html, /<aside class="ad-slot" aria-label="Advertisement"><\/aside>/);
  assert.doesNotMatch(html, />\s*PLAY NOW\s*</i);
});

test("homepage links to every supporting page", async () => {
  const html = await read("index.html");
  for (const path of ["about.html", "contact.html", "privacy.html", "terms.html"]) {
    assert.match(html, new RegExp(`href="${path}"`));
  }
});

test("homepage wires accessible progressive enhancement", async () => {
  const [html, css, script] = await Promise.all([
    read("index.html"),
    read("assets/css/site.css"),
    read("assets/js/site.js"),
  ]);

  assert.match(html, /data-game-shell/);
  assert.match(html, /data-game-grid/);
  assert.match(html, /aria-live="polite"/);
  assert.equal((html.match(/data-game-slug=/g) ?? []).length, 6);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /--miniplay-toolbar-height:\s*50px/);
  assert.match(css, /height:\s*calc\(100% \+ var\(--miniplay-toolbar-height\)\)/);
  assert.match(css, /\.game-shell:fullscreen::after/);
  assert.match(script, /createGameShellController/);
  assert.match(script, /getGameBySlug/);
});

test("guide has 600–700 words and responsible virtual-game language", async () => {
  const html = await read("index.html");
  const article = html.match(/<article id="how-to-play"[^>]*>([\s\S]*?)<\/article>/)?.[1] ?? "";
  const visible = article
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/g, " ");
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
