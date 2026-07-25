import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  dirname,
  join,
  resolve,
} from "node:path";

import {
  parseCsv,
  resolveColumns,
  stringifyCsv,
} from "./backlink-screening/csv.mjs";
import { screenBacklinks } from "./backlink-screening/screen.mjs";

const HELP_TEXT = `Usage: npm run filter-backlinks -- INPUT.csv [options]

Options:
  --output PATH       Accepted CSV path
  --rejected PATH     Rejected CSV path
  --concurrency N     Concurrent requests (default: 8)
  --timeout-ms N      Per-request timeout in ms (default: 10000)
  --help              Show this help`;

function positiveInteger(value, optionName) {
  if (!/^\d+$/.test(value ?? "") || Number(value) < 1) {
    throw new Error(`${optionName} must be a positive integer`);
  }
  return Number(value);
}

export function parseArguments(argumentsList) {
  const options = {
    input: null,
    output: null,
    rejected: null,
    concurrency: 8,
    timeoutMs: 10_000,
    help: false,
  };

  for (let index = 0; index < argumentsList.length; index += 1) {
    const argument = argumentsList[index];

    if (argument === "--help") {
      options.help = true;
      continue;
    }

    if (["--output", "--rejected", "--concurrency", "--timeout-ms"].includes(argument)) {
      const value = argumentsList[index + 1];
      if (value == null) {
        throw new Error(`${argument} requires a value`);
      }
      index += 1;

      if (argument === "--output") {
        options.output = value;
      } else if (argument === "--rejected") {
        options.rejected = value;
      } else if (argument === "--concurrency") {
        options.concurrency = positiveInteger(value, "--concurrency");
      } else {
        options.timeoutMs = positiveInteger(value, "--timeout-ms");
      }
      continue;
    }

    if (argument.startsWith("-")) {
      throw new Error(`Unknown option: ${argument}`);
    }
    if (options.input) {
      throw new Error(`Unexpected positional argument: ${argument}`);
    }
    options.input = argument;
  }

  if (!options.input && !options.help) {
    throw new Error(HELP_TEXT);
  }

  return options;
}

export function resolveReportPaths(input, output, rejected) {
  const inputPath = resolve(input);
  const inputDirectory = dirname(inputPath);
  const outputPath = resolve(
    output ?? join(inputDirectory, "filtered-backlinks.csv"),
  );
  const rejectedPath = resolve(
    rejected ?? join(inputDirectory, "rejected-backlinks.csv"),
  );

  if (outputPath === inputPath || rejectedPath === inputPath) {
    throw new Error("Report paths must not overwrite the input CSV");
  }
  if (outputPath === rejectedPath) {
    throw new Error("Accepted and rejected report paths must be different");
  }

  return {
    input: inputPath,
    output: outputPath,
    rejected: rejectedPath,
  };
}

function rejectionGroups(rejectedRows) {
  const counts = new Map();
  for (const row of rejectedRows) {
    const reason = row["Rejection Reason"] || "Unknown";
    const category = reason.split(":", 1)[0];
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return [...counts.entries()].sort((left, right) => (
    right[1] - left[1] || left[0].localeCompare(right[0])
  ));
}

function printSummary(inputCount, result, paths) {
  const lines = [
    `Input rows: ${inputCount}`,
    `Accepted: ${result.accepted.length}`,
    `Rejected: ${result.rejected.length}`,
    "Rejection reasons:",
  ];
  const groups = rejectionGroups(result.rejected);
  if (groups.length === 0) {
    lines.push("  None: 0");
  } else {
    for (const [reason, count] of groups) {
      lines.push(`  ${reason}: ${count}`);
    }
  }
  lines.push(
    `Accepted report: ${paths.output}`,
    `Rejected report: ${paths.rejected}`,
  );
  console.log(lines.join("\n"));
}

export async function main(argumentsList = process.argv.slice(2)) {
  const options = parseArguments(argumentsList);
  if (options.help) {
    console.log(HELP_TEXT);
    return;
  }

  const paths = resolveReportPaths(
    options.input,
    options.output,
    options.rejected,
  );
  const inputText = await readFile(paths.input, "utf8");
  const { headers, rows } = parseCsv(inputText);
  const columns = resolveColumns(headers);
  const result = await screenBacklinks({
    rows,
    headers,
    columns,
    concurrency: options.concurrency,
    timeoutMs: options.timeoutMs,
  });

  await Promise.all([
    writeFile(
      paths.output,
      stringifyCsv(result.accepted, result.acceptedHeaders),
    ),
    writeFile(
      paths.rejected,
      stringifyCsv(result.rejected, result.rejectedHeaders),
    ),
  ]);
  printSummary(rows.length, result, paths);
}

const isMain = process.argv[1]
  && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  main().catch((error) => {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
