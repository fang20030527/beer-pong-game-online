import {
  assessLinkRisk,
  classifyRegistration,
  extractPageFeatures,
  preScreenRow,
} from "./analysis.mjs";
import {
  fetchPage,
  mapConcurrent,
} from "./http.mjs";

function riskNotes(risk) {
  if (risk.score === 0) {
    return "";
  }
  return `Link risk score ${risk.score}: ${risk.signals.join("; ")}`;
}

function fetchedRejection(candidate, {
  reason,
  status = "",
  finalUrl = "",
  notes = "",
}) {
  return {
    rejection: {
      row: candidate.row,
      inputIndex: candidate.inputIndex,
      reason,
      status,
      finalUrl,
      notes,
    },
  };
}

async function screenFetchedCandidate(candidate, timeoutMs, fetchPageImpl) {
  let page;
  try {
    page = await fetchPageImpl(candidate.sourceUrl, { timeoutMs });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fetchedRejection(candidate, {
      reason: `Request failure: ${message}`,
    });
  }

  if (page.status !== 200) {
    return fetchedRejection(candidate, {
      reason: `Non-200 HTTP status: ${page.status}`,
      status: String(page.status),
      finalUrl: page.finalUrl,
    });
  }

  const features = extractPageFeatures(page.html, page.finalUrl);
  const risk = assessLinkRisk(features);
  const notes = riskNotes(risk);

  if (risk.rejected) {
    return fetchedRejection(candidate, {
      reason: "Suspected Link Farm/PBN",
      status: String(page.status),
      finalUrl: page.finalUrl,
      notes,
    });
  }

  return {
    accepted: {
      row: candidate.row,
      inputIndex: candidate.inputIndex,
      authorityScore: candidate.authorityScore,
      status: String(page.status),
      finalUrl: page.finalUrl,
      registrationRequired: classifyRegistration(page.html),
      notes,
    },
  };
}

function acceptedReportRow(result) {
  return {
    ...result.row,
    "HTTP Status": result.status,
    "Final URL": result.finalUrl,
    "Registration Required": result.registrationRequired,
    "Screening Notes": result.notes,
  };
}

function rejectedReportRow(result) {
  return {
    ...result.row,
    "HTTP Status": result.status,
    "Final URL": result.finalUrl,
    "Rejection Reason": result.reason,
    "Screening Notes": result.notes,
  };
}

export async function screenBacklinks({
  rows,
  headers,
  columns,
  concurrency = 8,
  timeoutMs = 10_000,
  fetchPageImpl = fetchPage,
}) {
  const preScreened = rows.map((row, inputIndex) => (
    preScreenRow(row, columns, inputIndex)
  ));
  const candidates = preScreened
    .filter((result) => result.candidate)
    .map((result) => result.candidate);
  const initialRejections = preScreened
    .filter((result) => result.rejection)
    .map((result) => result.rejection);

  const fetchedResults = await mapConcurrent(
    candidates,
    concurrency,
    (candidate) => screenFetchedCandidate(
      candidate,
      timeoutMs,
      fetchPageImpl,
    ),
  );

  const acceptedResults = fetchedResults
    .filter((result) => result.accepted)
    .map((result) => result.accepted)
    .sort((left, right) => (
      right.authorityScore - left.authorityScore
      || left.inputIndex - right.inputIndex
    ));
  const fetchedRejections = fetchedResults
    .filter((result) => result.rejection)
    .map((result) => result.rejection);
  const rejectedResults = [...initialRejections, ...fetchedRejections]
    .sort((left, right) => left.inputIndex - right.inputIndex);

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

  return {
    accepted: acceptedResults.map(acceptedReportRow),
    rejected: rejectedResults.map(rejectedReportRow),
    acceptedHeaders,
    rejectedHeaders,
  };
}
