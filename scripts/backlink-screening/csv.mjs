function readRecords(text) {
  const records = [];
  let record = [];
  let field = "";
  let quoted = false;
  let fieldStarted = false;

  const finishField = () => {
    record.push(field);
    field = "";
    fieldStarted = false;
  };

  const finishRecord = () => {
    finishField();
    if (record.some((value) => value !== "")) {
      records.push(record);
    }
    record = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (fieldStarted) {
        throw new Error("Invalid CSV: quote inside an unquoted field");
      }
      quoted = true;
      fieldStarted = true;
      continue;
    }

    if (character === ",") {
      finishField();
      continue;
    }

    if (character === "\n" || character === "\r") {
      finishRecord();
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
      continue;
    }

    field += character;
    fieldStarted = true;
  }

  if (quoted) {
    throw new Error("Invalid CSV: unterminated quoted field");
  }

  if (field !== "" || record.length > 0 || fieldStarted) {
    finishRecord();
  }

  return records;
}

export function parseCsv(text) {
  const records = readRecords(String(text).replace(/^\uFEFF/, ""));
  if (records.length === 0) {
    throw new Error("CSV is empty");
  }

  const headers = records[0];
  const normalizedHeaders = headers.map((header) => header.trim().toLowerCase());
  if (normalizedHeaders.some((header) => header === "")) {
    throw new Error("CSV contains an empty header");
  }
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    throw new Error("CSV contains duplicate headers");
  }

  const rows = records.slice(1).map((values, index) => {
    if (values.length > headers.length) {
      throw new Error(`CSV row ${index + 2} has more fields than the header`);
    }
    return Object.fromEntries(
      headers.map((header, columnIndex) => [header, values[columnIndex] ?? ""]),
    );
  });

  return { headers, rows };
}

export function stringifyCsv(rows, headers) {
  const encode = (value) => {
    const text = value == null ? "" : String(value);
    return /[",\r\n]/.test(text)
      ? `"${text.replaceAll('"', '""')}"`
      : text;
  };

  return `${[
    headers.map(encode).join(","),
    ...rows.map((row) => (
      headers.map((header) => encode(row[header])).join(",")
    )),
  ].join("\r\n")}\r\n`;
}

export function resolveColumns(headers) {
  const normalized = new Map(
    headers.map((header) => [header.trim().toLowerCase(), header]),
  );
  const find = (aliases) => (
    aliases
      .map((alias) => normalized.get(alias.toLowerCase()))
      .find(Boolean) ?? null
  );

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
