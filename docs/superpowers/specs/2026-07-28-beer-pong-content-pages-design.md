# Beer Pong Content Pages Design

**Date:** July 28, 2026  
**Status:** Approved for implementation planning

## Objective

Expand the single-page Beer Pong website into a focused content cluster with five
indexable English guides:

- `/how-to-play/`
- `/rules/`
- `/aim-tips/`
- `/variations/`
- `/beer-pong-setup/`

Each guide will target one distinct search intent, answer that intent immediately,
and lead readers naturally toward playing the browser game or reading the next
relevant guide.

## Audience and Editorial Boundary

The primary audience is a visitor looking for a free browser Beer Pong game or
practical help with playing it. Content will be browser-game-first, with
real-world play included only where it helps answer the query.

The guides will:

- Treat Beer Pong as an accuracy and timing challenge.
- Avoid implying that alcohol is required.
- Distinguish this site's single-player browser mechanics from common real-world
  rules and optional house rules.
- Avoid presenting regional or informal rules as universally official.
- Avoid unsupported statistics, health claims, or claims of competitive
  authority.

## Chosen Architecture

The site will use five independently rendered static HTML documents backed by a
shared generator.

Each route will be a directory containing an `index.html` file. This produces
clean, trailing-slash URLs while keeping the site compatible with static
hosting. Page content and metadata will live in one structured data source
consumed by the generator. The template will own shared navigation, analytics,
breadcrumbs, calls to action, related-guide cards, footer markup, and structured
data.

This structure was selected over five manually maintained HTML files because it
keeps shared markup consistent. It was selected over client-side routing because
fully rendered static documents provide stronger crawlability, resilience, and
accessibility for this project.

## Page Responsibilities

### `/how-to-play/`

**Primary keyword:** `how to play beer pong`

An end-to-end beginner guide. It will explain the site's desktop and mobile
controls, the throw sequence, the objective, how a made shot is recognized,
common first-round mistakes, and a short practice routine. A separate section
will explain how the browser game differs from common real-world team play.

### `/rules/`

**Primary keyword:** `beer pong rules`

A rules reference that clearly separates:

1. The rules enforced by this site's single-player browser game.
2. A common baseline for real-world play.
3. Optional house rules that players must agree on before beginning.

A comparison table will cover turn order, bounce shots, re-racks, redemption,
and the win condition. The page will state that real-world rule sets vary and
that the agreed rules take priority.

### `/aim-tips/`

**Primary keywords:** `beer pong aim tips`, `how to aim in beer pong`

A focused accuracy guide covering line, power, arc, repeatable reference points,
reading short/long/side misses, changing one variable at a time, and a compact
practice routine. Advice will apply first to this site's game, with a short
section noting which principles also transfer to a physical table.

### `/variations/`

**Primary keywords:** `beer pong variations`, `beer pong game modes`

A collection of skill-focused formats: solo rack, speed round, accuracy
challenge, limited-throw challenge, trick-shot round, and pass-and-play
competition. Social or real-world variations will be labeled as optional house
formats. Every format must be playable without alcohol.

### `/beer-pong-setup/`

**Primary keywords:** `beer pong table setup`, `beer pong cup arrangement`

A practical setup guide covering the ten-cup triangle, stable table space, ball
and cup choices, non-alcoholic cup filling, cleanup, and safe surroundings. A
simple cup-rack diagram will make the arrangement scannable. The page will also
explain that the browser version needs no physical equipment or download.

## Content Requirements

Each page will contain approximately 800–1,200 English words. The range is a
quality target rather than a reason to add filler.

Every page must include:

- A unique, keyword-led title under a practical search-snippet length.
- A unique meta description.
- One descriptive H1.
- An above-the-fold direct answer to the query.
- A logical H2/H3 hierarchy.
- At least one snippet-ready block such as ordered steps, a definition, a
  comparison table, or a concise checklist.
- Four or five visible FAQs that are specific to the page.
- A responsible-play note where real-world play is discussed.
- A call to action linking to the homepage game.
- Two or three contextually relevant next-guide links.

The FAQ JSON-LD must be generated from the same FAQ data used for visible
content, preventing schema and on-page answers from drifting apart.

## Visual Design

The content pages will extend the site's existing dark bar-arcade visual
language:

- Black and warm charcoal surfaces.
- Off-white editorial copy.
- Orange-red signals and gold accents.
- Condensed display type for headings and restrained body typography.
- Fine rules, numbered labels, and subtle ambient texture.

The content template will not include the full game canvas. Its hero will
prioritize fast content access with:

- Breadcrumbs.
- A section number and category eyebrow.
- Large H1.
- A concise direct answer.
- A compact reading-time or guide-type label only if it can be derived
  accurately.

Desktop pages will use an editorial main-column layout with a sticky table of
contents. Mobile pages will convert the table of contents into a compact,
horizontally scrollable section navigator. The shared template will provide step
cards, comparison tables, callouts, and related-guide cards. The setup page will
also include a cup-rack diagram.

Motion will be limited to a coordinated page entrance and hover/focus feedback.
All non-essential animation will be disabled under `prefers-reduced-motion`.

## Navigation and Internal Linking

The main content-page navigation will expose:

- Play
- How to Play
- Rules
- Aim Tips
- Variations
- Setup

On narrower screens, this navigation will use the existing menu pattern or a
compatible accessible expansion. Links must remain standard anchors in the
rendered HTML.

The homepage will receive a five-card guide hub with crawlable links to all new
routes. Its existing long guide will be reduced to an original summary so it
does not compete with `/how-to-play/` or duplicate the new cluster. The summary
will link to the full guide.

Related links will follow likely user progression:

- How to Play → Rules, Aim Tips
- Rules → How to Play, Variations, Setup
- Aim Tips → How to Play, Variations
- Variations → Rules, Aim Tips
- Setup → Rules, How to Play

The footer will include a compact link to the guide cluster without overwhelming
the legal links.

## Metadata and Structured Data

Each page will use:

- A self-referencing canonical URL on `https://www.playbeerpong.com/`.
- Open Graph title, description, type, image, and canonical URL.
- A large-image Twitter card.
- `Article` structured data with headline, description, URL, and publisher/site
  identity that can be supported by the project.
- `BreadcrumbList` structured data for Home → Guide.
- `FAQPage` structured data generated from the visible FAQ source.

The design will not add author credentials, review ratings, dates, or
organization claims that the site cannot substantiate.

## Build and File Boundaries

Implementation will introduce:

- A data module containing the five page definitions and page-specific content.
- A generator responsible only for rendering content-page HTML.
- A dedicated `assets/css/guides.css` stylesheet for content-page layout and
  modules, loaded after the existing site stylesheet.
- Minimal shared JavaScript for mobile navigation and table-of-contents
  enhancement only where native HTML/CSS cannot provide the behavior.
- Five generated route directories containing `index.html`.

The existing support-page generator remains responsible for About, Contact,
Privacy, and Terms. The content-page generator will not absorb those unrelated
pages.

## Sitemap and Crawlability

The sitemap will add exactly these canonical URLs:

- `https://www.playbeerpong.com/how-to-play/`
- `https://www.playbeerpong.com/rules/`
- `https://www.playbeerpong.com/aim-tips/`
- `https://www.playbeerpong.com/variations/`
- `https://www.playbeerpong.com/beer-pong-setup/`

No `/index.html` variants will be submitted. All internal links will point to
the canonical trailing-slash URLs.

## Error Handling and Progressive Enhancement

The pages must remain readable and navigable with JavaScript disabled. Mobile
navigation controls will expose correct expanded state when enhanced. If a
sticky or scroll-aware table of contents cannot initialize, its anchor links
will continue to work normally.

Long tables will scroll inside their own container on small screens rather than
forcing the entire page wider than the viewport.

## Testing and Acceptance Criteria

Automated tests will verify:

- All five generated `index.html` files exist.
- Each page has a unique title, meta description, H1, and canonical URL.
- The correct primary keyword appears naturally in the title, H1, first
  paragraph, and at least one section heading.
- Visible FAQ questions and answers match the generated FAQ JSON-LD.
- `Article`, `BreadcrumbList`, and `FAQPage` structured data parse as JSON.
- All local links resolve to a real file or directory route.
- Homepage links expose all five guides.
- The sitemap contains every canonical guide URL and no `/index.html` variants.
- Responsive navigation, focus styles, and reduced-motion rules remain present.
- Content contains no unfinished placeholders.

After generation, the full test suite will run. Browser validation will inspect
the homepage, `/how-to-play/`, and `/beer-pong-setup/` at desktop and phone
widths because those views cover the guide hub, standard prose modules, the
sticky/mobile table of contents, comparison structures, and the cup-rack
diagram.

## Out of Scope

This iteration will not add:

- A CMS or database.
- User accounts, comments, or saved progress.
- Additional languages.
- Live competitor or keyword-volume research.
- New games or changes to the Beer Pong game mechanics.
- Claims that any real-world rule set is universally official.
