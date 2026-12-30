import MailApiError from "./error.mjs";
import isValidCursor from "../websocket/cursor.mjs";

function decimalId(id) {
  if (!isValidCursor(id)) throw new TypeError("Expected a decimal string ID");
  return id;
}

function unsupportedError(requestId) {
  return new MailApiError(501, {
    request_id: requestId,
    error: {
      code: "unsupported_action",
      message: "This action requires an unavailable team mail feature.",
    },
  });
}

async function unsupported() {
  throw unsupportedError();
}

function inspection(result) {
  const { data, request_id } = result;
  if (!("inspect" in data)) {
    Object.defineProperty(data, "inspect", {
      get() {
        throw unsupportedError(request_id);
      },
    });
  }
  return result;
}

function webhookStatus(result) {
  for (const job of result.data.webhooks) {
    if (!("state" in job)) Object.defineProperty(job, "state", { value: job.status });
    if (!("requestCount" in job))
      Object.defineProperty(job, "requestCount", { value: job.attempts });
  }
  return result;
}

function unavailableMessage(id) {
  decimalId(id);
  return unsupported();
}

function createMailbox({ requestJson, withQuery, itemPath, json }) {
  const read = async (path, options = {}) => {
    if (options.queue === "open") return unsupported();
    for (const id of [options.beforeId, options.afterId]) {
      if (id != null) decimalId(id);
    }
    const retained = String(options.includeDeleted) === "true";
    const result = await requestJson(withQuery(path, options));
    if (retained && result?.data?.includeDeleted !== true) {
      throw new MailApiError(501, {
        request_id: result?.request_id,
        error: {
          code: "RETAINED_READ_UNSUPPORTED",
          message: "Server did not confirm retained access",
        },
      });
    }
    return result;
  };
  const source = (id, suffix) => itemPath("messages", decimalId(id), suffix);
  const collection = (name) => ({
    list: (filters) => read("/api/" + name, filters),
    get: (id, options) =>
      read(itemPath(name, options?.includeDeleted ? decimalId(id) : id), options),
  });
  return {
    unsupported,
    inbox: {
      list: (filters) =>
        filters?.queue === "open" ? unsupported() : requestJson(withQuery("/api/inbox", filters)),
    },
    sent: collection("sent"),
    messages: {
      ...collection("messages"),
      verifyMessage: unavailableMessage,
      resolveMessage: unavailableMessage,
      getReplyStatus: unavailableMessage,
      inspectMessage: (id, options = {}) => {
        const path = source(id, "/inspect");
        if (Object.values(options).some((value) => value !== undefined)) return unsupported();
        return requestJson(path).then(inspection);
      },
      getReplies: (id, options) => read(source(id, "/replies"), options),
      getWebhookStatus: (id) => requestJson(source(id, "/webhook-status")).then(webhookStatus),
      previewReply: (id, body = {}) => json("POST", source(id, "/preview"), body),
    },
  };
}
export default createMailbox;
