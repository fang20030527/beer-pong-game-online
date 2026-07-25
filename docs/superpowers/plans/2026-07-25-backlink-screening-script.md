# Backlink Screening Script Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Node.js command-line tool that screens a Semrush Backlink Audit CSV, reports rejected rows with reasons, and writes accepted candidates in descending authority-score order.

**Architecture:** Keep CSV handling, page analysis, HTTP fetching, screening orchestration, and CLI/file I/O in focused ES modules. The orchestrator will apply cheap deterministic checks before bounded concurrent GET requests, then pass fetched HTML through pure risk and registration classifiers.

**Tech Stack:** Node.js ES modules, built-in `fetch`, built-in `node:test`, built-in HTTP test server, no runtime dependencies.

## Global Constraints

- Required input columns are authority score and source URL; page title is optional.
- Recognize `Domain Authority Score`, `Authority Score`, and `AS` as authority aliases.
- Recognize `Source URL` and `URL` as source URL aliases.
- Recognize `Source Page Title`, `Page Title`, and `Title` as title aliases.
- Authority score 20 passes; scores below 20 are rejected.
- Preserve quoted commas, quotes, Unicode, and embedded newlines in CSV data.
- Send GET requests, follow redirects, use default concurrency 8, use default timeout 10 seconds, and retain at most 2 MiB per response.
- Accept only final HTTP status 200; record per-row request failures instead of aborting the run.
- Reject Link Farm/PBN risk scores of 4 or more using the exact scoring rules from the design.
- Classify comment registration as `Yes`, `No`, or empty without executing JavaScript or submitting forms.
- Preserve original input columns and never modify the input CSV.
- Default reports are `filtered-backlinks.csv` and `rejected-backlinks.csv` beside the input file.
- Refuse any configuration in which an output path equals the input path.

---

## File map

- Create `scripts/backlink-screening/csv.mjs`: RFC-style CSV parsing/encoding and Semrush column alias resolution.
- Create `scripts/backlink-screening/analysis.mjs`: deterministic row screening, HTML feature extraction, Link Farm/PBN scoring, and registration classification.
- Create `scripts/backlink-screening/http.mjs`: timeout-aware, size-bounded page fetching and concurrency mapping.
- Create `scripts/backlink-screening/screen.mjs`: full row pipeline, stable ranking, and accepted/rejected report construction.
- Create `scripts/filter-backlinks.mjs`: CLI argument parsing, file I/O, summaries, and process exit behavior.
- Create `tests/backlink-csv.test.mjs`: public CSV behavior.
- Create `tests/backlink-analysis.test.mjs`: public screening and classifier behavior.
- Create `tests/backlink-http.test.mjs`: local-server HTTP behavior.
- Create `tests/backlink-screening.test.mjs`: full pipeline and report behavior.
- Create `tests/backlink-cli.test.mjs`: command-line file integration.
- Modify `package.json`: expose an npm script for the CLI while retaining `node --test`.

---

### Task 1: CSV codec and Semrush column resolution

**Files:**
- Create: `scripts/backlink-screening/csv.mjs`
- Create: `tests/backlink-csv.test.mjs`

**Interfaces:**
- Consumes: UTF-8 CSV text.
- Produces: `parseCsv(text) -> { headers: string[], rows: object[] }`.
- Produces: `stringifyCsv(rows, headers) -> string`.
- Produces: `resolveColumns(headers) -> { authority: string, url: string, title: string | null }`.

- [ ] **Step 1: Write the failing public-interface tests**

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  parseCsv,
  resolveColumns,
  stringifyCsv,
} from "../scripts/backlink-screening/csv.mjs";

test("CSV round-trips quoted commas, quotes, Unicode, and newlines", () => {
  const input = [
    "Domain Authority Score,Source URL,Source Page Title",
    '20,https://example.com/a,"啤酒, ""游戏""\n第二行"',
    "",
  ].join("\r\n");
  const parsed = parseCsv(input);
  assert.deepEqual(parsed.rows, [{
    "Domain Authority Score": "20",
    "Source URL": "https://example.com/a",
    "Source Page Title": '啤酒, "游戏"\n第二行',
  }]);
  assert.deepEqual(parseCsv(stringifyCsv(parsed.rows, parsed.headers)), parsed);
});

test("column aliases are case-insensitive and title is optional", () => {
  assert.deepEqual(resolveColumns([" as ", "URL"]), {
    authority: " as ",
    url: "URL",
    title: null,
  });
});

test("missing required columns report their accepted aliases", () => {
  assert.throws(
    () => resolveColumns(["Source Page Title"]),
    /authority.*Domain Authority Score.*source URL.*Source URL/is,
  );
});
```

- [ ] **Step 2: Run the CSV tests and verify RED**

Run: `node --test tests/backlink-csv.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `csv.mjs`.

- [ ] **Step 3: Implement the CSV public interface**

Create a state-machine parser in `csv.mjs` that:

```js
export function parseCsv(text) {
  // Walk one character at a time, tracking quoted/unquoted state.
  // A doubled quote inside a quoted field becomes one quote.
  // CRLF, CR, and LF end records only outside quotes.
  // Reject an unterminated quote and duplicate/empty headers.
  // Omit a final fully empty record but preserve empty cells.
  // Return objects keyed by the original, untrimmed header text.
}

export function stringifyCsv(rows, headers) {
  const encode = (value) => {
    const text = value == null ? "" : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `${[
    headers.map(encode).join(","),
    ...rows.map((row) => headers.map((header) => encode(row[header])).join(",")),
  ].join("\r\n")}\r\n`;
}

export function resolveColumns(headers) {
  const normalized = new Map(
    headers.map((header) => [header.trim().toLowerCase(), header]),
  );
  const find = (aliases) => aliases
    .map((alias) => normalized.get(alias.toLowerCase()))
    .find(Boolean) ?? null;
  const authority = find(["Domain Authority Score", "Authority Score", "AS"]);
  const url = find(["Source URL", "URL"]);
  const title = find(["Source Page Title", "Page Title", "Title"]);
  if (!authority || !url) {
    throw new Error(
      "CSV requires an authority column (Domain Authority Score, Authority Score, or AS) "
      + "and a source URL column (Source URL or URL).",
    );
  }
  return { authority, url, title };
}
```

- [ ] **Step 4: Run the CSV tests and full suite**

Run: `node --test tests/backlink-csv.test.mjs`

Expected: 3 tests pass.

Run: `npm test`

Expected: all existing and new tests pass.

- [ ] **Step 5: Commit the independently usable CSV module**

```sh
git add scripts/backlink-screening/csv.mjs tests/backlink-csv.test.mjs docs/superpowers/plans/2026-07-25-backlink-screening-script.md
git commit -m "feat: add backlink CSV handling"
```

---

### Task 2: Deterministic checks and page classifiers

**Files:**
- Create: `scripts/backlink-screening/analysis.mjs`
- Create: `tests/backlink-analysis.test.mjs`

**Interfaces:**
- Consumes: a CSV row and resolved column names.
- Produces: `preScreenRow(row, columns, inputIndex) -> { candidate } | { rejection }`.
- Consumes: response HTML and final page URL.
- Produces: `extractPageFeatures(html, pageUrl) -> PageFeatures`.
- Produces: `assessLinkRisk(features) -> { score: number, rejected: boolean, signals: string[] }`.
- Produces: `classifyRegistration(html) -> "Yes" | "No" | ""`.

- [ ] **Step 1: Write failing tests for cheap filters**

```js
import assert from "node:assert/strict";
import test from "node:test";
import {
  assessLinkRisk,
  classifyRegistration,
  extractPageFeatures,
  preScreenRow,
} from "../scripts/backlink-screening/analysis.mjs";

const columns = {
  authority: "Domain Authority Score",
  url: "Source URL",
  title: "Source Page Title",
};

test("pre-screen accepts AS 20 and rejects lower, invalid, and spam URLs", () => {
  assert.equal(preScreenRow({
    "Domain Authority Score": "20",
    "Source URL": "https://example.com/post",
    "Source Page Title": "A useful article",
  }, columns, 3).candidate.authorityScore, 20);

  assert.match(preScreenRow({
    "Domain Authority Score": "19",
    "Source URL": "https://example.com/post",
  }, columns, 0).rejection.reason, /low authority/i);

  assert.match(preScreenRow({
    "Domain Authority Score": "44",
    "Source URL": "https://example.com/free-backlinks/list",
  }, columns, 0).rejection.reason, /spam term.*free-backlinks/i);

  assert.match(preScreenRow({
    "Domain Authority Score": "",
    "Source URL": "https://example.com",
  }, columns, 0).rejection.reason, /invalid authority/i);
});
```

- [ ] **Step 2: Run the focused test and verify RED, then implement pre-screening**

Run: `node --test tests/backlink-analysis.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

Implement:

```js
export const SPAM_TERMS = [
  "free-backlinks", "free_backlinks", "free backlinks",
  "seo-directory", "seo_directory", "seo directory",
  "backlink-directory", "link-directory", "submit-link", "buy-backlinks",
];

export function preScreenRow(row, columns, inputIndex) {
  const rawScore = String(row[columns.authority] ?? "").trim();
  const authorityScore = Number(rawScore);
  const sourceUrl = String(row[columns.url] ?? "").trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    return { rejection: { row, inputIndex, reason: "Invalid source URL", status: "", finalUrl: "", notes: "" } };
  }
  if (!Number.isFinite(authorityScore)) {
    return { rejection: { row, inputIndex, reason: "Invalid authority score", status: "", finalUrl: "", notes: "" } };
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return { rejection: { row, inputIndex, reason: "Invalid source URL protocol", status: "", finalUrl: "", notes: "" } };
  }
  if (authorityScore < 20) {
    return { rejection: { row, inputIndex, reason: `Low authority score: ${authorityScore}`, status: "", finalUrl: "", notes: "" } };
  }
  const haystack = `${sourceUrl} ${columns.title ? row[columns.title] ?? "" : ""}`.toLowerCase();
  const matchedTerm = SPAM_TERMS.find((term) => haystack.includes(term));
  if (matchedTerm) {
    return { rejection: { row, inputIndex, reason: `Spam term: ${matchedTerm}`, status: "", finalUrl: "", notes: "" } };
  }
  return { candidate: { row, inputIndex, authorityScore, sourceUrl } };
}
```

Run: `node --test tests/backlink-analysis.test.mjs`

Expected: the pre-screen test passes.

- [ ] **Step 3: Add failing tests for exact risk scoring**

Append:

```js
test("risk scoring rejects only at four points", () => {
  assert.deepEqual(assessLinkRisk({
    title: "Understanding private blog networks",
    visibleText: "A private blog network can be risky.",
    finalUrl: "https://example.com/article",
    externalLinkCount: 5,
    visibleWordCount: 500,
    distinctExternalHostCount: 5,
  }).rejected, false);

  assert.deepEqual(assessLinkRisk({
    title: "Partner resources",
    visibleText: "Resources",
    finalUrl: "https://example.com/resources",
    externalLinkCount: 120,
    visibleWordCount: 400,
    distinctExternalHostCount: 60,
  }), {
    score: 4,
    rejected: true,
    signals: [
      "at least 100 external links and at least one per four visible words",
      "external links reach at least 50 distinct hosts",
    ],
  });
});

test("feature extraction counts only external HTTP(S) links", () => {
  const html = `
    <title>Links</title>
    <p>One two three four</p>
    <a href="/inside">inside</a>
    <a href="https://other.example/a">one</a>
    <a href="https://second.example/b">two</a>`;
  assert.deepEqual(extractPageFeatures(html, "https://site.example/page"), {
    title: "Links",
    visibleText: "Links One two three four inside one two",
    finalUrl: "https://site.example/page",
    externalLinkCount: 2,
    visibleWordCount: 8,
    distinctExternalHostCount: 2,
  });
});
```

Implement HTML comment/script/style removal, basic entity decoding, title/text
extraction, absolute URL resolution, external hostname counting, and the exact
3/2/2 point rules. Deduplicate the 3-point textual signal even when a phrase
appears in more than one field.

Run: `node --test tests/backlink-analysis.test.mjs`

Expected: the pre-screen and risk tests pass.

- [ ] **Step 4: Add and pass registration-classification tests**

Append:

```js
test("registration classification prefers explicit login requirements", () => {
  assert.equal(
    classifyRegistration('<div id="comments">Please <a href="/login">log in to comment</a><textarea name="comment"></textarea></div>'),
    "Yes",
  );
  assert.equal(
    classifyRegistration('<form id="commentform"><textarea name="comment"></textarea><button type="submit">Post comment</button></form>'),
    "No",
  );
  assert.equal(
    classifyRegistration('<form><textarea name="message"></textarea><button>Contact us</button></form>'),
    "",
  );
  assert.equal(classifyRegistration("<main>No comment interface</main>"), "");
});
```

Implement `classifyRegistration` with explicit phrases checked first. Return
`No` only when a `<form>` has comment/reply semantics in its id, class, action,
or nearby text and contains both a textarea and submit control.

Run: `node --test tests/backlink-analysis.test.mjs`

Expected: all analysis tests pass.

- [ ] **Step 5: Run the full suite and commit**

Run: `npm test`

Expected: all tests pass.

```sh
git add scripts/backlink-screening/analysis.mjs tests/backlink-analysis.test.mjs
git commit -m "feat: add backlink page classifiers"
```

---

### Task 3: Bounded HTTP fetching and concurrency

**Files:**
- Create: `scripts/backlink-screening/http.mjs`
- Create: `tests/backlink-http.test.mjs`

**Interfaces:**
- Produces: `fetchPage(url, options) -> Promise<{ status, finalUrl, html }>`; throws an error whose message identifies timeout, transport, or body-read failure.
- Produces: `mapConcurrent(items, concurrency, mapper) -> Promise<results[]>`, preserving input order.

- [ ] **Step 1: Write a failing local-server integration test**

```js
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { fetchPage, mapConcurrent } from "../scripts/backlink-screening/http.mjs";

async function withServer(handler, run) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("fetchPage follows redirects and returns final 200 HTML", async () => {
  await withServer((request, response) => {
    if (request.url === "/start") {
      response.writeHead(302, { location: "/final" }).end();
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<p>ok</p>");
  }, async (origin) => {
    assert.deepEqual(await fetchPage(`${origin}/start`), {
      status: 200,
      finalUrl: `${origin}/final`,
      html: "<p>ok</p>",
    });
  });
});

test("fetchPage reports non-200 status without hiding it", async () => {
  await withServer((_request, response) => {
    response.writeHead(404).end("missing");
  }, async (origin) => {
    assert.equal((await fetchPage(origin)).status, 404);
  });
});
```

- [ ] **Step 2: Run the HTTP tests and verify RED**

Run: `node --test tests/backlink-http.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement redirect/status fetching and verify GREEN**

Implement `fetchPage` with:

```js
export async function fetchPage(url, {
  timeoutMs = 10_000,
  maxBytes = 2 * 1024 * 1024,
  fetchImpl = globalThis.fetch,
} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs} ms`)), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "BacklinkScreeningTool/1.0 (+local SEO audit)" },
    });
    // Read response.body with a reader until EOF or maxBytes.
    // Cancel after maxBytes, decode retained bytes as UTF-8, and return status/url/html.
  } catch (error) {
    if (controller.signal.aborted) throw new Error(`Request timeout: ${url}`, { cause: error });
    throw new Error(`Request failure: ${url}: ${error.message}`, { cause: error });
  } finally {
    clearTimeout(timer);
  }
}
```

Run: `node --test tests/backlink-http.test.mjs`

Expected: redirect and non-200 tests pass.

- [ ] **Step 4: Add size, timeout, and concurrency tests**

Add tests that:

- return no more than a configured `maxBytes` from a larger body;
- reject a delayed local response with `/timeout/i`;
- map `[1, 2, 3, 4]` with concurrency 2, assert no more than two mapper calls
  run simultaneously, and assert results remain `[2, 4, 6, 8]`;
- reject concurrency values below 1.

Implement worker-loop `mapConcurrent`:

```js
export async function mapConcurrent(items, concurrency, mapper) {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Concurrency must be a positive integer");
  }
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await mapper(items[index], index);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}
```

Run: `node --test tests/backlink-http.test.mjs`

Expected: all HTTP tests pass.

- [ ] **Step 5: Run the full suite and commit**

Run: `npm test`

Expected: all tests pass.

```sh
git add scripts/backlink-screening/http.mjs tests/backlink-http.test.mjs
git commit -m "feat: add bounded backlink fetcher"
```

---

### Task 4: Screening pipeline and reports

**Files:**
- Create: `scripts/backlink-screening/screen.mjs`
- Create: `tests/backlink-screening.test.mjs`

**Interfaces:**
- Consumes: parsed CSV rows, original headers, resolved columns, and injected fetch options.
- Produces: `screenBacklinks({ rows, headers, columns, concurrency, timeoutMs, fetchPageImpl }) -> Promise<{ accepted, rejected, acceptedHeaders, rejectedHeaders }>` where report rows contain original fields plus the specified report fields.

- [ ] **Step 1: Write the failing end-to-end pipeline test**

```js
import assert from "node:assert/strict";
import test from "node:test";
import { screenBacklinks } from "../scripts/backlink-screening/screen.mjs";

const headers = ["Domain Authority Score", "Source URL", "Source Page Title"];
const columns = {
  authority: "Domain Authority Score",
  url: "Source URL",
  title: "Source Page Title",
};

test("pipeline rejects by reason and stably ranks accepted rows", async () => {
  const rows = [
    { "Domain Authority Score": "30", "Source URL": "https://good.test/a", "Source Page Title": "A" },
    { "Domain Authority Score": "19", "Source URL": "https://low.test", "Source Page Title": "Low" },
    { "Domain Authority Score": "40", "Source URL": "https://good.test/b", "Source Page Title": "B" },
    { "Domain Authority Score": "40", "Source URL": "https://good.test/c", "Source Page Title": "C" },
    { "Domain Authority Score": "50", "Source URL": "https://missing.test", "Source Page Title": "Missing" },
  ];
  const fetchPageImpl = async (url) => url.includes("missing")
    ? { status: 404, finalUrl: url, html: "missing" }
    : { status: 200, finalUrl: `${url}/final`, html: '<form id="commentform"><textarea name="comment"></textarea><button type="submit">Post comment</button></form>' };

  const result = await screenBacklinks({
    rows, headers, columns, concurrency: 2, timeoutMs: 100, fetchPageImpl,
  });

  assert.deepEqual(
    result.accepted.map((row) => row["Source Page Title"]),
    ["B", "C", "A"],
  );
  assert.equal(result.accepted[0]["HTTP Status"], "200");
  assert.equal(result.accepted[0]["Registration Required"], "No");
  assert.match(
    result.rejected.find((row) => row["Source Page Title"] === "Low")["Rejection Reason"],
    /low authority/i,
  );
  assert.equal(
    result.rejected.find((row) => row["Source Page Title"] === "Missing")["HTTP Status"],
    "404",
  );
});
```

- [ ] **Step 2: Run the pipeline test and verify RED**

Run: `node --test tests/backlink-screening.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement the orchestration path**

Implement `screenBacklinks` to:

1. call `preScreenRow` for every input row;
2. fetch only candidates through `mapConcurrent`;
3. convert thrown fetch errors to `Request failure` rejected rows;
4. reject final non-200 status with `Non-200 HTTP status: N`;
5. extract features, assess risk, and reject scores of 4 or more;
6. classify registration for accepted pages;
7. stable-sort accepted internal results by score descending then input index;
8. append output fields without mutating original row objects.

Define headers exactly:

```js
const acceptedHeaders = [
  ...headers,
  "HTTP Status",
  "Final URL",
  "Registration Required",
  "Screening Notes",
];
const rejectedHeaders = [
  ...headers,
  "HTTP Status",
  "Final URL",
  "Rejection Reason",
  "Screening Notes",
];
```

Run: `node --test tests/backlink-screening.test.mjs`

Expected: the end-to-end pipeline test passes.

- [ ] **Step 4: Add error, risk, and immutability coverage**

Add tests proving:

- a thrown timeout becomes a rejected row and later rows still complete;
- structural risk score 4 produces `Suspected Link Farm/PBN` plus signal notes;
- a score below 4 stays accepted with its signal notes;
- source rows are deeply equal to a copy after screening;
- report headers exactly match the design.

Run: `node --test tests/backlink-screening.test.mjs`

Expected: all pipeline tests pass.

- [ ] **Step 5: Run full suite and commit**

Run: `npm test`

Expected: all tests pass.

```sh
git add scripts/backlink-screening/screen.mjs tests/backlink-screening.test.mjs
git commit -m "feat: add backlink screening pipeline"
```

---

### Task 5: CLI, report writing, summary, and user documentation

**Files:**
- Create: `scripts/filter-backlinks.mjs`
- Create: `tests/backlink-cli.test.mjs`
- Modify: `package.json`

**Interfaces:**
- CLI: `node scripts/filter-backlinks.mjs INPUT.csv [--output PATH] [--rejected PATH] [--concurrency N] [--timeout-ms N]`.
- Package command: `npm run filter-backlinks -- INPUT.csv`.
- Exit 0 on a completed screening run; exit nonzero for invalid CLI options, unreadable/invalid CSV, or unsafe path configuration.

- [ ] **Step 1: Write failing CLI parser and path-safety tests**

Create tests that dynamically import:

```js
import {
  parseArguments,
  resolveReportPaths,
} from "../scripts/filter-backlinks.mjs";
```

Assert:

```js
assert.deepEqual(parseArguments(["input.csv"]), {
  input: "input.csv",
  output: null,
  rejected: null,
  concurrency: 8,
  timeoutMs: 10_000,
});
assert.throws(() => parseArguments([]), /usage/i);
assert.throws(() => parseArguments(["a.csv", "--concurrency", "0"]), /positive integer/i);
assert.throws(() => parseArguments(["a.csv", "--timeout-ms", "no"]), /positive integer/i);
assert.throws(
  () => resolveReportPaths("/tmp/a.csv", "/tmp/a.csv", "/tmp/rejected.csv"),
  /must not overwrite the input/i,
);
```

The module must guard execution with:

```js
const isMain = process.argv[1]
  && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  main().catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  });
}
```

- [ ] **Step 2: Run the CLI tests and verify RED**

Run: `node --test tests/backlink-cli.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement argument parsing, file I/O, and summary**

Implement `main` to:

```js
const options = parseArguments(process.argv.slice(2));
const paths = resolveReportPaths(options.input, options.output, options.rejected);
const inputText = await readFile(paths.input, "utf8");
const { headers, rows } = parseCsv(inputText.replace(/^\uFEFF/, ""));
const columns = resolveColumns(headers);
const result = await screenBacklinks({
  rows,
  headers,
  columns,
  concurrency: options.concurrency,
  timeoutMs: options.timeoutMs,
});
await Promise.all([
  writeFile(paths.output, stringifyCsv(result.accepted, result.acceptedHeaders)),
  writeFile(paths.rejected, stringifyCsv(result.rejected, result.rejectedHeaders)),
]);
printSummary(rows.length, result, paths);
```

Summary format:

```text
Input rows: N
Accepted: N
Rejected: N
Rejection reasons:
  Low authority score: N
  ...
Accepted report: /absolute/path/filtered-backlinks.csv
Rejected report: /absolute/path/rejected-backlinks.csv
```

Group reasons by their stable prefix before the first colon so individual
status codes and scores do not fragment counts.

- [ ] **Step 4: Add a real child-process integration test**

In a temporary directory:

1. start a local HTTP server with one 200 comment-form route and one 404 route;
2. write a Semrush-format CSV containing AS 30/200, AS 10, and AS 40/404 rows;
3. spawn `node scripts/filter-backlinks.mjs INPUT --concurrency 2 --timeout-ms 500`;
4. assert exit code 0 and summary counts 1 accepted/2 rejected;
5. parse both generated reports with `parseCsv`;
6. assert accepted output has the `Registration Required` value `No`;
7. assert rejected output contains low-authority and non-200 reasons.

Run: `node --test tests/backlink-cli.test.mjs`

Expected: all CLI tests pass.

- [ ] **Step 5: Add the npm command and usage help**

Modify `package.json`:

```json
{
  "scripts": {
    "test": "node --test",
    "filter-backlinks": "node scripts/filter-backlinks.mjs"
  }
}
```

Make `--help` print:

```text
Usage: npm run filter-backlinks -- INPUT.csv [options]

Options:
  --output PATH       Accepted CSV path
  --rejected PATH     Rejected CSV path
  --concurrency N     Concurrent requests (default: 8)
  --timeout-ms N      Per-request timeout in ms (default: 10000)
  --help              Show this help
```

Run: `npm run filter-backlinks -- --help`

Expected: help text and exit code 0.

- [ ] **Step 6: Run all verification**

Run: `npm test`

Expected: all existing and backlink-screening tests pass.

Run: `node --check scripts/filter-backlinks.mjs`

Expected: no output and exit code 0.

Run: `git diff --check`

Expected: no output and exit code 0.

- [ ] **Step 7: Commit the finished CLI**

```sh
git add package.json scripts/filter-backlinks.mjs tests/backlink-cli.test.mjs
git commit -m "feat: add Semrush backlink screening CLI"
```

---

### Task 6: Safe sample-file smoke test

**Files:**
- No source changes expected.
- Input: `/Users/cathug/Downloads/backlink_audit_domains_30559944_2026-07-25.csv`
- Output: paths under a fresh temporary directory, not beside the user's input.

**Interfaces:**
- Consumes: the supplied 6,555-row Semrush CSV.
- Produces: a dry smoke-test report only if the user authorizes live requests to all URLs; otherwise performs parse-only validation.

- [ ] **Step 1: Validate the supplied CSV without network access**

Run a Node one-liner that imports `parseCsv` and `resolveColumns`, reads the
supplied file, and prints only row count and resolved column names.

Expected:

```text
rows=6555
authority=Domain Authority Score
url=Source URL
title=Source Page Title
```

- [ ] **Step 2: Avoid an unsolicited 6,555-URL crawl**

Do not run the full CLI against the supplied file during implementation
verification unless the user explicitly authorizes the live crawl. The local
HTTP integration tests are the acceptance test for network behavior.

- [ ] **Step 3: Final repository checks**

Run: `git status --short`

Expected: clean working tree after all planned commits.

Run: `git log -6 --oneline`

Expected: the design commit followed by focused implementation commits.
