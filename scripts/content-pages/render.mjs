import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const ORIGIN = "https://www.playbeerpong.com";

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

function renderPrimaryNav(activeSlug) {
  const links = [
    ["/#play", "Play", "play"],
    ["/how-to-play/", "How to Play", "how-to-play"],
    ["/rules/", "Rules", "rules"],
    ["/aim-tips/", "Aim Tips", "aim-tips"],
    ["/variations/", "Variations", "variations"],
    ["/beer-pong-setup/", "Setup", "beer-pong-setup"],
  ];

  return links
    .map(([href, label, slug]) => {
      const current = slug === activeSlug ? ' aria-current="page"' : "";
      return `<a href="${href}"${current}>${label}</a>`;
    })
    .join("\n      ");
}

function renderToc(page) {
  return page.toc
    .map(
      ({ id, label }, index) =>
        `<a href="#${escapeHtml(id)}"><span>${String(index + 1).padStart(2, "0")}</span>${escapeHtml(label)}</a>`,
    )
    .join("\n        ");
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
        mainEntityOfPage: pageUrl(page.slug),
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

function resolveProjectRoot(projectRoot) {
  return projectRoot instanceof URL ? fileURLToPath(projectRoot) : projectRoot;
}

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
  <meta property="og:image:width" content="1731">
  <meta property="og:image:height" content="909">
  <meta property="og:image:alt" content="A Beer Pong ball arcing toward ten red cups on a warm, low-poly bar table.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${ORIGIN}/assets/og.png">
  <meta name="twitter:image:alt" content="A Beer Pong ball arcing toward ten red cups on a warm, low-poly bar table.">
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
    <nav id="site-nav" aria-label="Primary">
      ${renderPrimaryNav(page.slug)}
    </nav>
  </header>

  <main id="main-content" class="guide-page">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="/">Home</a>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(page.h1)}</span>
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
          <p>Keep this guide nearby, play one focused rack, and make one clear correction after each throw.</p>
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
</html>
`;
}

export async function generateContentPages({ projectRoot, pages }) {
  const root = resolveProjectRoot(projectRoot);

  for (const page of pages) {
    const directory = join(root, page.slug);
    await mkdir(directory, { recursive: true });
    await writeFile(
      join(directory, "index.html"),
      renderContentPage(page, pages),
      "utf8",
    );
  }
}
