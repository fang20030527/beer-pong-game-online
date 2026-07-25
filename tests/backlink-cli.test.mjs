import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { parseCsv } from "../scripts/backlink-screening/csv.mjs";
import {
  parseArguments,
  resolveReportPaths,
} from "../scripts/filter-backlinks.mjs";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));

function runNode(argumentsList) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(process.execPath, argumentsList, {
      cwd: projectRoot,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.once("error", rejectRun);
    child.once("close", (code) => resolveRun({ code, stdout, stderr }));
  });
}

test("CLI parser applies defaults and rejects unsafe values", () => {
  assert.deepEqual(parseArguments(["input.csv"]), {
    input: "input.csv",
    output: null,
    rejected: null,
    concurrency: 8,
    timeoutMs: 10_000,
    help: false,
  });
  assert.throws(() => parseArguments([]), /usage/i);
  assert.throws(
    () => parseArguments(["a.csv", "--concurrency", "0"]),
    /positive integer/i,
  );
  assert.throws(
    () => parseArguments(["a.csv", "--timeout-ms", "no"]),
    /positive integer/i,
  );
  assert.throws(
    () => resolveReportPaths("/tmp/a.csv", "/tmp/a.csv", "/tmp/rejected.csv"),
    /must not overwrite the input/i,
  );
});

test("CLI writes accepted and rejected reports from a Semrush CSV", async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "backlink-cli-"));
  const server = createServer((request, response) => {
    if (request.url === "/ok") {
      response.writeHead(200, { "content-type": "text/html" });
      response.end(
        '<form id="commentform"><textarea name="comment"></textarea><button type="submit">Post comment</button></form>',
      );
      return;
    }
    response.writeHead(404).end("missing");
  });
  await new Promise((resolveListen) => (
    server.listen(0, "127.0.0.1", resolveListen)
  ));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;

  try {
    const inputPath = join(temporaryDirectory, "input.csv");
    await writeFile(inputPath, [
      "Domain Authority Score,Source URL,Source Page Title",
      `30,${origin}/ok,Good`,
      `10,${origin}/low,Low`,
      `40,${origin}/missing,Missing`,
      "",
    ].join("\r\n"));

    const result = await runNode([
      "scripts/filter-backlinks.mjs",
      inputPath,
      "--concurrency",
      "2",
      "--timeout-ms",
      "500",
    ]);

    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Input rows: 3/);
    assert.match(result.stdout, /Accepted: 1/);
    assert.match(result.stdout, /Rejected: 2/);

    const accepted = parseCsv(
      await readFile(join(temporaryDirectory, "filtered-backlinks.csv"), "utf8"),
    );
    const rejected = parseCsv(
      await readFile(join(temporaryDirectory, "rejected-backlinks.csv"), "utf8"),
    );
    assert.equal(accepted.rows[0]["Registration Required"], "No");
    assert.match(
      rejected.rows.find((row) => row["Source Page Title"] === "Low")["Rejection Reason"],
      /low authority/i,
    );
    assert.match(
      rejected.rows.find((row) => row["Source Page Title"] === "Missing")["Rejection Reason"],
      /non-200/i,
    );
  } finally {
    await new Promise((resolveClose, rejectClose) => {
      server.close((error) => (error ? rejectClose(error) : resolveClose()));
    });
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});
