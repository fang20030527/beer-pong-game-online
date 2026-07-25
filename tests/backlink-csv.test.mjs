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
