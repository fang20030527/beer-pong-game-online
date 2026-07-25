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

test("pre-screen accepts AS 20 and rejects lower, invalid, and spam rows", () => {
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

  assert.match(preScreenRow({
    "Domain Authority Score": "50",
    "Source URL": "ftp://example.com/file",
  }, columns, 0).rejection.reason, /invalid source URL protocol/i);
});

test("risk scoring rejects only at four points", () => {
  assert.equal(assessLinkRisk({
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
