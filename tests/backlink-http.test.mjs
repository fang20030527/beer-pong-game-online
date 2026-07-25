import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";

import {
  fetchPage,
  mapConcurrent,
} from "../scripts/backlink-screening/http.mjs";

async function withServer(handler, run) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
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

test("fetchPage bounds retained response content", async () => {
  await withServer((_request, response) => {
    response.writeHead(200).end("abcdefgh");
  }, async (origin) => {
    assert.equal((await fetchPage(origin, { maxBytes: 5 })).html, "abcde");
  });
});

test("fetchPage reports request timeouts", async () => {
  await withServer((_request, response) => {
    setTimeout(() => response.writeHead(200).end("late"), 50);
  }, async (origin) => {
    await assert.rejects(
      fetchPage(origin, { timeoutMs: 10 }),
      /timeout/i,
    );
  });
});

test("mapConcurrent limits active work and preserves order", async () => {
  let active = 0;
  let peak = 0;
  const result = await mapConcurrent([1, 2, 3, 4], 2, async (value) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return value * 2;
  });

  assert.deepEqual(result, [2, 4, 6, 8]);
  assert.equal(peak, 2);
  await assert.rejects(
    mapConcurrent([1], 0, async (value) => value),
    /positive integer/i,
  );
});
