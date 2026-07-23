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
      <p>The Beer Pong game is delivered through Miniplay's official embed player. This website does not modify, repackage, or claim ownership of that game. Visit the <a href="https://www.miniplay.com/game/beer-pong">game page on Miniplay</a> for game-specific information.</p>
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
      <p>For questions about gameplay or compatibility, visit the <a href="https://www.miniplay.com/game/beer-pong">Beer Pong page on Miniplay</a>. The game is hosted by a third party, so this website cannot provide account, save-data, or technical support for the game itself.</p>
      <h2>Website feedback</h2>
      <p>If you notice an accessibility, content, or layout issue, keep the page URL and a short description of what happened. Those details will help once the official contact channel is published.</p>`,
  },
  privacy: {
    title: "Privacy Policy — Beer Pong Game Online",
    description: "Read the privacy policy for the static Beer Pong Game Online website and its embedded third-party game.",
    body: `
      <p class="eyebrow">Effective July 23, 2026</p>
      <h1>Privacy policy</h1>
      <p>This website is a static browser experience. It does not currently offer accounts or accept form submissions. It uses Google Analytics 4 and Microsoft Clarity to understand how visitors use the site.</p>
      <h2>Analytics</h2>
      <p>Google Analytics and Microsoft Clarity may collect information such as pages visited, approximate location, device and browser details, and interactions with the website. These services may use cookies or similar technologies to provide analytics, including session recordings and heatmaps from Clarity. You can limit this collection through browser privacy controls and the providers' opt-out tools.</p>
      <h2>Embedded game</h2>
      <p>The homepage loads a cross-origin game from Miniplay infrastructure. When the game loads, your browser connects directly to that third party. Miniplay or the game may receive standard request data such as your IP address, browser information, device information, and referring page, and may use browser storage according to its own policies.</p>
      <h2>Local interface state</h2>
      <p>The website uses in-page JavaScript for navigation, fullscreen controls, load status, and related-game notices. The initial release does not send that interface state to this website's server.</p>
      <h2>Advertising</h2>
      <p>The page contains a reserved advertisement area, but the initial release does not include live AdSense code. This policy must be updated before advertising or any measurement technology beyond those described above is activated.</p>
      <h2>Your choices</h2>
      <p>You can block third-party content through browser settings or content controls. Doing so may prevent the embedded game from loading. You can instead open the game page on Miniplay using the fallback link.</p>`,
  },
  terms: {
    title: "Terms of Use — Beer Pong Game Online",
    description: "Read the terms that apply when using Beer Pong Game Online and its third-party embedded game.",
    body: `
      <p class="eyebrow">Effective July 23, 2026</p>
      <h1>Terms of use</h1>
      <p>By using this website, you agree to use it lawfully and to respect the rights of the website, Miniplay, the game rights holders, and other visitors.</p>
      <h2>Third-party game</h2>
      <p>The Beer Pong game is delivered through Miniplay's official embed player. All game ownership, availability, controls, and game-specific terms remain with their respective owners. Embedding the game does not imply sponsorship or endorsement.</p>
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
    <a class="footer-wordmark" href="index.html">BEER//PONG</a>
    <nav aria-label="Footer">
      <a href="about.html">About</a>
      <a href="contact.html">Contact</a>
      <a href="privacy.html">Privacy Policy</a>
      <a href="terms.html">Terms</a>
    </nav>
    <p>Virtual skill. Real accuracy.</p>
  </footer>`;

const googleTag = `<!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-TYTPY8BPVS"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());

    gtag('config', 'G-TYTPY8BPVS');
  </script>`;

const clarityTag = `<!-- Microsoft Clarity -->
  <script type="text/javascript">
    (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "xr0dksqqen");
  </script>`;

function renderPage({ title, description, body }, slug) {
  return `<!doctype html>
<html lang="en">
<head>
  ${googleTag}
  ${clarityTag}
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="https://www.playbeerpong.com/${slug}.html">
  <meta name="theme-color" content="#090a09">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
  <header class="site-header">
    <a class="wordmark" href="index.html" aria-label="Beer Pong home">
      <span>BEER</span><i aria-hidden="true"></i><span>PONG</span>
    </a>
    <nav class="support-nav" aria-label="Supporting page"><a href="index.html">Back to game ↗</a></nav>
  </header>
  <main class="legal-page">${body}</main>
  ${footer}
</body>
</html>
`;
}

await Promise.all(
  Object.entries(pages).map(([slug, page]) => writeFile(`${slug}.html`, renderPage(page, slug))),
);
