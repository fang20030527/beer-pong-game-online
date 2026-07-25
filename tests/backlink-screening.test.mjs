import assert from "node:assert/strict";
import test from "node:test";

import { screenBacklinks } from "../scripts/backlink-screening/screen.mjs";

const headers = [
  "Domain Authority Score",
  "Source URL",
  "Source Page Title",
];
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
  const fetchPageImpl = async (url) => (
    url.includes("missing")
      ? { status: 404, finalUrl: url, html: "missing" }
      : {
          status: 200,
          finalUrl: `${url}/final`,
          html: '<form id="commentform"><textarea name="comment"></textarea><button type="submit">Post comment</button></form>',
        }
  );

  const result = await screenBacklinks({
    rows,
    headers,
    columns,
    concurrency: 2,
    timeoutMs: 100,
    fetchPageImpl,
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

test("pipeline records request and risk failures without mutating input", async () => {
  const rows = [
    { "Domain Authority Score": "60", "Source URL": "https://error.test", "Source Page Title": "Error" },
    { "Domain Authority Score": "50", "Source URL": "https://farm.test", "Source Page Title": "Farm" },
    { "Domain Authority Score": "40", "Source URL": "https://article.test", "Source Page Title": "Article" },
  ];
  const originalRows = structuredClone(rows);
  const farmLinks = Array.from(
    { length: 100 },
    (_unused, index) => `<a href="https://host-${index % 60}.example/path">link</a>`,
  ).join("");
  const fetchPageImpl = async (url) => {
    if (url.includes("error")) {
      throw new Error("Request timeout");
    }
    if (url.includes("farm")) {
      return {
        status: 200,
        finalUrl: url,
        html: `<title>Partners</title><p>Links</p>${farmLinks}`,
      };
    }
    return {
      status: 200,
      finalUrl: url,
      html: "<title>What is a private blog network?</title><p>Educational article with no directory.</p>",
    };
  };

  const result = await screenBacklinks({
    rows,
    headers,
    columns,
    concurrency: 2,
    timeoutMs: 100,
    fetchPageImpl,
  });

  assert.deepEqual(rows, originalRows);
  assert.deepEqual(result.acceptedHeaders, [
    ...headers,
    "HTTP Status",
    "Final URL",
    "Registration Required",
    "Screening Notes",
  ]);
  assert.deepEqual(result.rejectedHeaders, [
    ...headers,
    "HTTP Status",
    "Final URL",
    "Rejection Reason",
    "Screening Notes",
  ]);
  assert.match(
    result.rejected.find((row) => row["Source Page Title"] === "Error")["Rejection Reason"],
    /request failure.*timeout/i,
  );
  const farm = result.rejected.find((row) => row["Source Page Title"] === "Farm");
  assert.match(farm["Rejection Reason"], /suspected Link Farm\/PBN/i);
  assert.match(farm["Screening Notes"], /score 4/i);
  assert.match(result.accepted[0]["Screening Notes"], /score 3/i);
});
