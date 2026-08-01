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
    'class="guide-hub"',
    'id="how-to-play"',
    "<footer",
  ];

  let cursor = -1;
  for (const marker of orderedMarkers) {
    const next = html.indexOf(marker);
    assert.ok(next > cursor, `${marker} must appear in page order`);
    cursor = next;
  }

  assert.match(
    html,
    /<canvas[^>]+data-game-canvas[^>]+aria-label="Beer Pong throwing game"/s,
  );
  assert.match(
    html,
    /<script defer src="assets\/dist\/beer-pong-game\.js"><\/script>/,
  );
  assert.match(html, /data-charge/);
  assert.match(html, /data-rotate-overlay/);
  assert.match(html, /data-result/);
  assert.doesNotMatch(html, /<iframe[^>]+(?:miniplay|itch\.zone)/s);
  assert.match(html, /<aside class="ad-slot" aria-label="Advertisement"><\/aside>/);
  assert.doesNotMatch(html, />\s*PLAY NOW\s*</i);
});

test("homepage links to every supporting page", async () => {
  const html = await read("index.html");
  for (const path of ["about.html", "contact.html", "privacy.html", "terms.html"]) {
    assert.match(html, new RegExp(`href="${path}"`));
  }
});

test("homepage exposes the five-guide content hub", async () => {
  const html = await read("index.html");
  const links = [
    ["/how-to-play/", "How to Play"],
    ["/rules/", "Rules"],
    ["/aim-tips/", "Aim Tips"],
    ["/variations/", "Variations"],
    ["/beer-pong-setup/", "Setup"],
  ];

  assert.match(
    html,
    /<section class="guide-hub"[^>]+aria-labelledby="guide-hub-title"/,
  );
  for (const [href, label] of links) {
    assert.match(html, new RegExp(`href="${href}"[\\s\\S]*${label}`));
  }
});

test("homepage game copy links naturally to every specialist guide", async () => {
  const html = await read("index.html");
  const gameSection = html.match(
    /<section class="game-section"[\s\S]*?<\/section>/,
  )?.[0] ?? "";
  const guideIntro = gameSection.match(
    /<p class="game-guide-intro">([\s\S]*?)<\/p>/,
  )?.[1] ?? "";

  assert.ok(guideIntro, "the game section must include its guide introduction");
  for (const href of [
    "/how-to-play/",
    "/rules/",
    "/aim-tips/",
    "/variations/",
    "/beer-pong-setup/",
  ]) {
    assert.match(guideIntro, new RegExp(`href="${href}"`));
  }
});

test("every page loads the configured Google Analytics tag once", async () => {
  for (const path of [
    "index.html",
    "how-to-play/index.html",
    "rules/index.html",
    "aim-tips/index.html",
    "variations/index.html",
    "beer-pong-setup/index.html",
    "about.html",
    "contact.html",
    "privacy.html",
    "terms.html",
  ]) {
    const html = await read(path);
    assert.match(
      html,
      /<head>\s*<!-- Google tag \(gtag\.js\) -->/,
      `${path} must place the Google tag immediately after <head>`,
    );
    assert.equal(
      (html.match(/googletagmanager\.com\/gtag\/js\?id=G-TYTPY8BPVS/g) ?? []).length,
      1,
      `${path} must load the GA4 script once`,
    );
    assert.equal(
      (html.match(/gtag\('config', 'G-TYTPY8BPVS'\)/g) ?? []).length,
      1,
      `${path} must configure the GA4 property once`,
    );
  }
});

test("every page loads the configured Microsoft Clarity tag once", async () => {
  for (const path of [
    "index.html",
    "how-to-play/index.html",
    "rules/index.html",
    "aim-tips/index.html",
    "variations/index.html",
    "beer-pong-setup/index.html",
    "about.html",
    "contact.html",
    "privacy.html",
    "terms.html",
  ]) {
    const html = await read(path);
    assert.equal(
      (html.match(/xr0dksqqen/g) || []).length,
      1,
      `${path} must load the configured Clarity project once`,
    );
    assert.match(
      html,
      /<head>[\s\S]*https:\/\/www\.clarity\.ms\/tag\/[\s\S]*xr0dksqqen[\s\S]*<\/head>/,
      `${path} must place the Clarity tag inside <head>`,
    );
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
  assert.match(css, /\.game-canvas/);
  assert.match(css, /\.game-hud/);
  assert.match(css, /\.game-rotate/);
  assert.match(css, /env\(safe-area-inset-right\)/);
  assert.match(script, /createGameShellController/);
  assert.match(script, /BeerPongGame/);
  assert.match(script, /getGameBySlug/);
});

test("the embedded game stage can shrink with a phone-width shell", async () => {
  const css = await read("assets/css/site.css");
  const stageRule = css.match(/\.game-stage\s*\{([^}]*)\}/)?.[1] ?? "";

  assert.match(
    stageRule,
    /min-height:\s*0/,
    "the stage must not exceed its aspect-ratio shell on narrow screens",
  );
});

test("site copy describes the local game and source truthfully", async () => {
  const [home, about, privacy] = await Promise.all([
    read("index.html"),
    read("about.html"),
    read("privacy.html"),
  ]);

  assert.doesNotMatch(home, /Miniplay's official embedded player/i);
  assert.doesNotMatch(about, /embedded player/i);
  assert.doesNotMatch(privacy, /embedded third-party game/i);
  assert.match(about, /original WebGL throwing game/i);
  assert.match(privacy, /game settings remain on this device/i);
});

test("homepage guide is a concise responsible summary linking to the full guide", async () => {
  const html = await read("index.html");
  const article = html.match(/<article id="how-to-play"[^>]*>([\s\S]*?)<\/article>/)?.[1] ?? "";
  const visible = article
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/g, " ");
  const words = visible.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? [];

  assert.ok(words.length >= 180 && words.length <= 320, `guide has ${words.length} words`);
  assert.match(visible, /virtual skill game/i);
  assert.match(visible, /does not require.*drinking/i);
  assert.match(article, /href="\/how-to-play\/"/);
});

test("homepage structured data describes the playable game", async () => {
  const html = await read("index.html");

  assert.match(html, /"@type":\s*"VideoGame"/);
  assert.doesNotMatch(html, /"@type":\s*"FAQPage"/);
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/www\.playbeerpong\.com\/">/,
  );
});

test("supporting pages are complete and share navigation", async () => {
  for (const path of ["about.html", "contact.html", "privacy.html", "terms.html"]) {
    const html = await read(path);
    assert.match(html, /<!doctype html>/i);
    assert.match(html, /href="assets\/css\/site\.css"/);
    assert.match(html, /href="index\.html"/);
    assert.match(
      html,
      new RegExp(
        `<link rel="canonical" href="https://www\\.playbeerpong\\.com/${path}">`,
      ),
    );
    assert.match(html, /<main[^>]+class="legal-page"/);
    assert.doesNotMatch(html, /example\.com|TBD|TODO/i);
  }
});

test("sitemap exposes every canonical page and is declared in robots.txt", async () => {
  const [robots, sitemap] = await Promise.all([
    read("robots.txt"),
    read("sitemap.xml"),
  ]);
  const origin = "https://www.playbeerpong.com";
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

  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.match(robots, new RegExp(`Sitemap: ${origin.replaceAll(".", "\\.")}/sitemap\\.xml`));
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);

  const submittedUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.deepEqual(submittedUrls, canonicalUrls);
  assert.doesNotMatch(sitemap, /\/index\.html/);
  assert.doesNotMatch(sitemap, /<priority>|<changefreq>/);
});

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
