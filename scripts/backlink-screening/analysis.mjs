export const SPAM_TERMS = Object.freeze([
  "free-backlinks",
  "free_backlinks",
  "free backlinks",
  "seo-directory",
  "seo_directory",
  "seo directory",
  "backlink-directory",
  "link-directory",
  "submit-link",
  "buy-backlinks",
]);

const LINK_RISK_PHRASES = Object.freeze([
  "link farm",
  "private blog network",
  "pbn links",
  "free backlinks",
  "buy backlinks",
  "backlink directory",
]);

function rejectedRow(row, inputIndex, reason) {
  return {
    rejection: {
      row,
      inputIndex,
      reason,
      status: "",
      finalUrl: "",
      notes: "",
    },
  };
}

export function preScreenRow(row, columns, inputIndex) {
  const rawScore = String(row[columns.authority] ?? "").trim();
  const authorityScore = Number(rawScore);
  const sourceUrl = String(row[columns.url] ?? "").trim();

  if (rawScore === "" || !Number.isFinite(authorityScore)) {
    return rejectedRow(row, inputIndex, "Invalid authority score");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    return rejectedRow(row, inputIndex, "Invalid source URL");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return rejectedRow(row, inputIndex, "Invalid source URL protocol");
  }

  if (authorityScore < 20) {
    return rejectedRow(
      row,
      inputIndex,
      `Low authority score: ${authorityScore}`,
    );
  }

  const title = columns.title ? row[columns.title] ?? "" : "";
  const searchable = `${sourceUrl} ${title}`.toLowerCase();
  const matchedTerm = SPAM_TERMS.find((term) => searchable.includes(term));
  if (matchedTerm) {
    return rejectedRow(row, inputIndex, `Spam term: ${matchedTerm}`);
  }

  return {
    candidate: {
      row,
      inputIndex,
      authorityScore,
      sourceUrl,
    },
  };
}

function decodeHtmlEntities(text) {
  const namedEntities = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };

  return text
    .replace(/&#(\d+);/g, (_match, digits) => (
      String.fromCodePoint(Number(digits))
    ))
    .replace(/&#x([\da-f]+);/gi, (_match, digits) => (
      String.fromCodePoint(Number.parseInt(digits, 16))
    ))
    .replace(/&([a-z]+);/gi, (match, name) => (
      namedEntities[name.toLowerCase()] ?? match
    ));
}

function textFromHtml(html) {
  return decodeHtmlEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(html) {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  return match ? textFromHtml(match[1]) : "";
}

function extractExternalHosts(html, pageUrl) {
  const baseUrl = new URL(pageUrl);
  const hosts = [];
  const linkPattern = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;

  for (const match of html.matchAll(linkPattern)) {
    const href = match[1] ?? match[2] ?? match[3] ?? "";
    try {
      const linkedUrl = new URL(href, baseUrl);
      if (
        ["http:", "https:"].includes(linkedUrl.protocol)
        && linkedUrl.hostname.toLowerCase() !== baseUrl.hostname.toLowerCase()
      ) {
        hosts.push(linkedUrl.hostname.toLowerCase());
      }
    } catch {
      // Invalid and non-URL href values do not contribute a risk signal.
    }
  }

  return hosts;
}

export function extractPageFeatures(html, pageUrl) {
  const visibleText = textFromHtml(html);
  const externalHosts = extractExternalHosts(html, pageUrl);
  const visibleWords = visibleText.match(/[\p{L}\p{N}]+(?:['’_-][\p{L}\p{N}]+)*/gu) ?? [];

  return {
    title: extractTitle(html),
    visibleText,
    finalUrl: pageUrl,
    externalLinkCount: externalHosts.length,
    visibleWordCount: visibleWords.length,
    distinctExternalHostCount: new Set(externalHosts).size,
  };
}

export function assessLinkRisk(features) {
  const signals = [];
  let score = 0;
  const searchable = [
    features.finalUrl,
    features.title,
    features.visibleText,
  ].join(" ").toLowerCase();

  if (LINK_RISK_PHRASES.some((phrase) => searchable.includes(phrase))) {
    score += 3;
    signals.push("explicit Link Farm/PBN phrase");
  }

  if (
    features.externalLinkCount >= 100
    && features.externalLinkCount * 4 >= Math.max(features.visibleWordCount, 1)
  ) {
    score += 2;
    signals.push(
      "at least 100 external links and at least one per four visible words",
    );
  }

  if (features.distinctExternalHostCount >= 50) {
    score += 2;
    signals.push("external links reach at least 50 distinct hosts");
  }

  return {
    score,
    rejected: score >= 4,
    signals,
  };
}

export function classifyRegistration(html) {
  const visibleText = textFromHtml(html).toLowerCase();
  const explicitRequirement = [
    /\b(?:log|sign)\s+in\s+to\s+(?:comment|reply|post)\b/,
    /\bregister\s+to\s+(?:comment|reply|post)\b/,
    /\bmust\s+be\s+(?:logged|signed)\s+in\b/,
    /\b(?:login|registration)\s+(?:is\s+)?required\b/,
    /\b(?:commenting|replies?)\s+(?:is|are)\s+reserved\s+for\s+(?:registered\s+)?users\b/,
  ];

  if (explicitRequirement.some((pattern) => pattern.test(visibleText))) {
    return "Yes";
  }

  const forms = html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form\s*>/gi);
  for (const form of forms) {
    const attributes = form[1];
    const body = form[2];
    const semanticText = `${attributes} ${textFromHtml(body)}`.toLowerCase();
    const commentSemantics = /\b(?:comment|reply|response)\b/.test(semanticText);
    const hasTextarea = /<textarea\b/i.test(body);
    const hasSubmitControl = (
      /<button\b[^>]*type\s*=\s*["']?submit\b/i.test(body)
      || /<input\b[^>]*type\s*=\s*["']?submit\b/i.test(body)
      || /<button\b[^>]*>[\s\S]*?(?:comment|reply|post)[\s\S]*?<\/button\s*>/i.test(body)
    );

    if (commentSemantics && hasTextarea && hasSubmitControl) {
      return "No";
    }
  }

  return "";
}
