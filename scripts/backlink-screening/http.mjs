const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;

async function readBoundedBody(body, maxBytes) {
  if (!body) {
    return "";
  }

  const reader = body.getReader();
  const chunks = [];
  let retainedBytes = 0;

  try {
    while (retainedBytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      const remaining = maxBytes - retainedBytes;
      const retainedChunk = value.byteLength > remaining
        ? value.subarray(0, remaining)
        : value;
      chunks.push(retainedChunk);
      retainedBytes += retainedChunk.byteLength;

      if (retainedBytes >= maxBytes) {
        await reader.cancel("Response analysis limit reached");
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(retainedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(combined);
}

export async function fetchPage(url, {
  timeoutMs = 10_000,
  maxBytes = DEFAULT_MAX_BYTES,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
    throw new Error("Timeout must be a positive integer");
  }
  if (!Number.isInteger(maxBytes) || maxBytes < 1) {
    throw new Error("Response byte limit must be a positive integer");
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "BacklinkScreeningTool/1.0 (+local SEO audit)",
      },
    });
    const html = await readBoundedBody(response.body, maxBytes);

    return {
      status: response.status,
      finalUrl: response.url || url,
      html,
    };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`Request timeout: ${url}`, { cause: error });
    }
    throw new Error(
      `Request failure: ${url}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function mapConcurrent(items, concurrency, mapper) {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Concurrency must be a positive integer");
  }

  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, items.length) },
      () => worker(),
    ),
  );

  return results;
}
