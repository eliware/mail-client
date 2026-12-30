import createRequest from "./transport/request.mjs";
import normalizeBaseUrl from "./transport/base-url.mjs";

const defaultTimeoutMs = 15_000;
const noOperation = () => {};
const silentLogger = { debug: noOperation, warn: noOperation, error: noOperation };

function createTransport({
  baseUrl,
  getAccessToken,
  fetchImpl = globalThis.fetch,
  timeoutMs = defaultTimeoutMs,
  logger = silentLogger,
} = {}) {
  const apiOrigin = normalizeBaseUrl(baseUrl);
  if (typeof getAccessToken !== "function") {
    throw new TypeError("getAccessToken must be a function");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1) {
    throw new TypeError("timeoutMs must be a positive safe integer");
  }
  if (
    typeof logger?.debug !== "function" ||
    typeof logger?.warn !== "function" ||
    typeof logger?.error !== "function"
  ) {
    throw new TypeError("logger must provide debug, warn, and error methods");
  }

  const request = createRequest({ apiOrigin, getAccessToken, fetchImpl, timeoutMs, logger });

  async function requestJson(path, options) {
    const response = await request(path, options);
    try {
      return await response.json();
    } catch (error) {
      const requestId = response.headers.get("x-request-id");
      if (requestId && Object.isExtensible(error)) {
        error.requestId = requestId;
      }
      throw error;
    }
  }

  return { request, requestJson, baseUrl: apiOrigin };
}

export default createTransport;
