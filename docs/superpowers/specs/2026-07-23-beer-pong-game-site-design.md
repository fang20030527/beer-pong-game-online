# Beer Pong Game Website Design

Date: 2026-07-23  
Status: Approved for implementation planning

## 1. Goal

Build a fast, English-language browser game website centered on an immediately playable Beer Pong game. The page follows the search-oriented information hierarchy of sites such as wordly.org without copying its visual design. It should load the game above the fold, explain the game clearly, reserve stable advertising space, introduce related games, and provide enough original content for a useful standalone search result.

The initial release is a single-game website. The Beer Pong game is supplied by Splashing Spray on itch.io and embedded as a cross-origin Unity WebGL iframe.

## 2. Confirmed Product Decisions

- The website and all SEO content are in English.
- The game loads directly; there is no “Play Now” interstitial.
- The implementation uses static HTML, CSS, and JavaScript.
- The primary visual direction is a dark basement arcade with orange-red light and small beer-gold accents.
- Six related-game cards are visually complete but use replaceable placeholder destinations.
- The AdSense area is a responsive visual placeholder until publisher and ad-unit IDs are available.
- About, Contact, Privacy Policy, and Terms are real lightweight pages.

## 3. Information Architecture

The homepage uses this order:

1. Header with the Beer Pong wordmark and anchor navigation.
2. Playable game area containing the itch.io iframe.
3. H1 and a one-to-two-sentence introduction.
4. Responsive AdSense placeholder.
5. Six recommended-game cards.
6. A 600–700 word SEO guide.
7. Categorized related games and Beer Pong variations.
8. Footer linking to About, Contact, Privacy Policy, and Terms.

The header navigation links to `#play`, `#how-to-play`, `#more-games`, and `#about`. On small screens it becomes a compact accessible menu.

## 4. Visual Direction

The visual concept is “neon basement arcade.” The page uses an almost-black background, warm charcoal surfaces, molten orange-red for interaction and emphasis, and restrained beer-gold details. Thin borders, scan-line texture, compact status labels, and squared cards create an arcade-machine character. The presentation remains controlled enough for long-form reading.

The game is the dominant object on the first screen. The H1 sits directly below it and uses a condensed display face, while body content uses a highly legible humanist sans-serif. Orange-red is reserved for active states, key words, focus rings, and small highlights rather than flooding every section.

Motion consists of a short page-entry sequence, a restrained game-frame glow, and card hover responses. All nonessential motion stops when the visitor requests reduced motion.

## 5. Components and Responsibilities

### Header

Displays the wordmark, page anchors, and mobile menu control. It stays visually compact so it does not push the game below the fold. The menu works with pointer, touch, and keyboard input.

### Game Shell

Owns the game status bar, loading treatment, responsive frame, iframe, fallback message, external itch.io link, and fullscreen control. It preserves the game’s intended aspect ratio without horizontal overflow.

The iframe source is:

`https://html-classic.itch.zone/html/1067484/Beer%20Pong%20WebGL/index.html?v=1782672279`

The iframe receives fullscreen, autoplay, gamepad, motion-sensor, and other permissions already declared by itch.io for the published game. The iframe is title-labeled for assistive technology.

### Intro

Contains the single page H1, the short description, and compact capability labels such as “Free to play,” “Fullscreen ready,” and “Desktop + mobile.”

### Advertisement Slot

Reserves a fixed minimum height across breakpoints and is visibly labeled “Advertisement.” Its markup is isolated so real AdSense code can replace the placeholder without reworking the page.

### Recommended Games

Renders six cards from a small JavaScript data object. Each entry includes a title, category, visual modifier, and future destination. The initial destination triggers a non-disruptive “Coming soon” message rather than navigating away.

The card illustrations are built from original CSS geometry and gradients so the first release has no external image-licensing dependency.

### SEO Guide

Contains descriptive sections for How to Play, Controls, Scoring, Aiming Tips, Popular Variations, and FAQ. The guide explains that this is a virtual skill game and does not require real drinking. It avoids unsupported claims and unnatural keyword repetition.

### Related Categories

Groups future content under Party Games, Trick-Shot Games, Table Games, and Beer Pong Variations. Category items may share the same placeholder behavior as the cards until real destinations are supplied.

### Footer and Legal Pages

The footer links to independent `about.html`, `contact.html`, `privacy.html`, and `terms.html` documents. These pages share the homepage header, typography, palette, and footer but use a narrower reading column. Until the owner supplies an email address, the Contact page gives general inquiry guidance without inventing contact details.

## 6. Behavior and Data Flow

The browser parses the static page and applies the base layout before JavaScript runs. JavaScript then initializes the mobile menu, loading status, fullscreen action, and recommended-game card data.

The game shell begins in a loading state. A successful iframe `load` event removes the progress treatment. Because the iframe is cross-origin, the parent page does not inspect or control game internals.

If no load event arrives within 12 seconds, the shell replaces the progress treatment with a concise recovery message and a link to the original itch.io game page. A late iframe load may still clear the fallback if the document remains active.

Fullscreen uses the browser Fullscreen API on the game shell. If the API is unavailable, the control is hidden rather than shown in a broken state.

## 7. Responsive Design

- Large desktop: centered content container; wide game frame; three recommended cards per row.
- Tablet: wide game frame; two or three cards per row depending on available width.
- Mobile: single-column reading flow; two cards per row where practical, otherwise one; compact navigation; touch targets at least 44 CSS pixels.
- The iframe never exceeds the viewport width.
- Advertisement space has breakpoint-specific minimum heights to prevent cumulative layout shift.

## 8. Accessibility

- Semantic landmarks include header, nav, main, article, aside, and footer.
- The page uses one H1 followed by ordered H2 and H3 headings.
- All controls are keyboard reachable and have visible orange-red focus states.
- The mobile menu exposes its expanded state with `aria-expanded`.
- The iframe and decorative CSS artwork have appropriate accessible names or hidden semantics.
- Text and control contrast meet WCAG AA targets.
- Reduced-motion preferences disable nonessential animations.

## 9. SEO and Metadata

The homepage includes a unique title, meta description, Open Graph metadata, Twitter card metadata, favicon, and `theme-color`. A canonical URL is added only when the production domain is known.

JSON-LD describes the page with `VideoGame` and `FAQPage` data where the visible content supports the claims. Structured data must exactly match visible page information. The game guide is original, useful, and approximately 600–700 English words.

## 10. Failure Handling

- Iframe blocked or slow: show recovery copy and an “Open on itch.io” link.
- Fullscreen unsupported: hide the fullscreen control.
- JavaScript unavailable: preserve the full content, iframe, navigation anchors, legal links, and readable game cards in the HTML.
- Placeholder related-game link used: display “Coming soon” without changing location.
- CSS animation unsupported or disabled: retain the final static layout.

## 11. Validation

Implementation is complete when:

- The game is immediately visible and begins loading without an extra play button.
- The iframe loads from the verified itch.io WebGL URL.
- The page has no horizontal overflow at 360, 768, 1024, and 1440 CSS pixels.
- Header navigation, mobile menu, fullscreen behavior, fallback link, and placeholder cards work.
- Keyboard navigation reaches every interactive element in a sensible order.
- Reduced-motion mode has no nonessential animation.
- About, Contact, Privacy Policy, and Terms contain no dead links.
- The page has no avoidable console errors.
- Basic Lighthouse checks show no critical accessibility or SEO failures.
- The advertisement placeholder does not cause layout shift.

## 12. Out of Scope

- Rebuilding or modifying the Beer Pong game.
- Multiplayer accounts, leaderboards, saved scores, or authentication.
- A content management system.
- Live AdSense integration before credentials are provided.
- Real destinations for recommended games.
- Analytics, consent management, and production-domain configuration.
