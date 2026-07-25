# Backlink Screening Script Design

## Purpose

Build a Node.js command-line tool that screens a Semrush Backlink Audit CSV and
produces a ranked list of backlink outreach candidates. The tool must work with
the supplied export, whose relevant columns are `Domain Authority Score`,
`Source URL`, and `Source Page Title`. It must not depend on a nonexistent
Semrush `Page Type` column.

## Command-line interface

The tool will run from the project root:

```sh
node scripts/filter-backlinks.mjs INPUT.csv
```

Optional flags will allow the user to set:

- the accepted-candidate output path;
- the rejected-row output path;
- request concurrency;
- per-request timeout.

Defaults:

- accepted output: `filtered-backlinks.csv` beside the input file;
- rejected output: `rejected-backlinks.csv` beside the input file;
- concurrency: 8;
- timeout: 10 seconds per request.

The command will print a summary containing the input row count, accepted row
count, rejected row count, and rejection counts grouped by reason. It will exit
nonzero for an unreadable or structurally invalid CSV, but individual page
request failures will be recorded as row-level rejections and will not stop the
run.

## Input compatibility

Column names will be matched case-insensitively after trimming whitespace. The
tool will recognize these aliases:

- Authority score: `Domain Authority Score`, `Authority Score`, `AS`
- Source page URL: `Source URL`, `URL`
- Source page title: `Source Page Title`, `Page Title`, `Title`

Authority score and source URL are required. Page title is optional. Rows with a
missing or nonnumeric authority score or an invalid HTTP(S) source URL will be
rejected with an explicit reason.

The CSV reader and writer must preserve quoted commas, quotes, Unicode text, and
embedded newlines according to normal CSV quoting rules. The accepted output
will preserve all original columns in their original order.

## Screening pipeline

Rows will pass through the following stages in order:

1. **Input validation:** Reject malformed rows, invalid HTTP(S) URLs, and missing
   or nonnumeric authority scores.
2. **Authority threshold:** Reject authority scores below 20. A score of exactly
   20 passes.
3. **Spam terms:** Search the normalized source URL and page title for a
   configurable built-in list that initially includes `free-backlinks`,
   `free_backlinks`, `free backlinks`, `seo-directory`, `seo_directory`,
   `seo directory`, `backlink-directory`, `link-directory`, `submit-link`, and
   `buy-backlinks`. Reject on the first match.
4. **Page request:** Send a GET request with a descriptive user agent, follow
   normal HTTP redirects, apply the configured timeout, and read only a bounded
   amount of response body. Reject unless the final response status is exactly
   200. DNS, TLS, connection, redirect, timeout, and body-read failures are also
   rejected and recorded separately.
5. **Link-farm/PBN assessment:** Inspect the final URL and the fetched HTML.
   Reject only when the risk score reaches 4 points under the rules below.
6. **Registration assessment:** Inspect accepted page HTML for explicit login,
   registration, and usable comment-form signals.
7. **Ranking:** Sort accepted rows by authority score descending. Rows with equal
   scores retain their original input order.

The input file is never modified.

## Link-farm/PBN risk assessment

Semrush Backlink Audit does not provide a `Page Type` field in the supplied CSV,
so Link Farm/PBN detection is heuristic. The implementation will use transparent
signals rather than claim certainty.

The first version will use this explicit score:

- 3 points when the final URL, page title, or visible text contains `link farm`,
  `private blog network`, `PBN links`, `free backlinks`, `buy backlinks`, or
  `backlink directory`;
- 2 points when the page contains at least 100 external links and at least one
  external link per four visible words;
- 2 points when those external links point to at least 50 distinct registrable
  or hostname-level external domains.

A total of 4 or more points causes rejection. Thus, a textual signal alone or a
single structural signal cannot reject a page, while the combination of two
strong structural signals can. These conservative initial thresholds reduce
false positives on legitimate resource pages. Every scored signal and the
resulting rejection reason will be written to the rejected CSV.

This mechanism is a triage heuristic, not proof that a domain belongs to a PBN.
The rejected report exists so that the user can restore false positives
manually.

## Comment registration assessment

`Registration Required` will have one of three values:

- `Yes`: the page contains an explicit comment/reply login requirement, such as
  “log in to comment”, “sign in to reply”, or “register to post”.
- `No`: the page contains an apparently usable comment or reply form, including
  a comment textarea and submission control, without a login requirement.
- Empty: the page has no detectable comment interface, the signals conflict, or
  the tool cannot determine the requirement reliably.

Explicit registration signals take precedence over form signals. The detector
will only inspect the fetched HTML and will not create accounts, submit forms,
execute page JavaScript, or bypass access controls. JavaScript-rendered comment
widgets may therefore remain unclassified.

## Output files

The accepted CSV will contain the original columns followed by:

- `HTTP Status`
- `Final URL`
- `Registration Required`
- `Screening Notes`

`HTTP Status` will be `200` for every accepted row. `Final URL` makes redirects
visible. `Screening Notes` will contain concise non-rejection observations, such
as heuristic signals below the rejection threshold.

The rejected CSV will contain the original columns followed by:

- `HTTP Status`
- `Final URL`
- `Rejection Reason`
- `Screening Notes`

Possible rejection reason categories include invalid input, low authority score,
spam term, non-200 status, request failure, and suspected Link Farm/PBN.

## Architecture

The implementation will keep each responsibility isolated:

- CLI parsing and process exit behavior;
- CSV decoding, column resolution, and CSV encoding;
- deterministic row checks;
- bounded concurrent HTTP fetching;
- page-feature extraction;
- Link Farm/PBN risk scoring;
- comment-registration classification;
- result sorting and report writing.

The top-level function will coordinate these components without containing their
internal logic. Pure detection functions will accept strings or extracted page
features and return explicit results, making them independently testable.

## Safety and network behavior

The tool performs GET requests to third-party URLs present in a user-supplied
file. It will:

- limit concurrency and request duration;
- retain at most 2 MiB of each response body for analysis;
- follow redirects only through Node.js fetch behavior;
- accept only final HTTP(S) URLs;
- avoid form submission, authentication, cookies, and browser automation;
- continue after per-row failures;
- write results only to the selected output files.

If an output path already exists, the tool will replace that report as part of
an explicit run. It will reject configurations where an output path equals the
input path.

## Testing

Tests will use Node's built-in test runner and the script's public interfaces.
HTTP behavior will be exercised with a local test server, not live websites.
Coverage will include:

- CSV quoting, Unicode, commas, and embedded newlines;
- supplied and aliased column names;
- invalid and missing input fields;
- the inclusive AS 20 threshold;
- spam-term matching;
- redirects, status 200, non-200 responses, and timeouts;
- low-risk resource pages versus high-confidence Link Farm/PBN pages;
- `Yes`, `No`, and empty registration classifications;
- descending authority-score order with stable ties;
- accepted and rejected report columns and reasons;
- protection against overwriting the input file.

## Non-goals

The first version will not use a Semrush API key, interpret Toxic Score as a
direct Link Farm/PBN label, execute client-side JavaScript, solve CAPTCHAs,
create accounts, submit comments, or guarantee that heuristic classifications
are correct.
