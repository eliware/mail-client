import MailApiError from "./error.mjs";
import isValidCursor from "../websocket/cursor.mjs";

function decimalId(id) {
  if (!isValidCursor(id)) throw new TypeError("Expected a decimal string ID");
  return id;
}

function createMailbox({ requestJson, withQuery, itemPath, json }) {
  const read = async (path, options = {}) => {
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
    sent: collection("sent"),
    messages: {
      ...collection("messages"),
      inspectMessage: (id) => requestJson(source(id, "/inspect")),
      getReplies: (id, options) => read(source(id, "/replies"), options),
      getWebhookStatus: (id) => requestJson(source(id, "/webhook-status")),
      previewReply: (id, body = {}) => json("POST", source(id, "/preview"), body),
    },
  };
}
export default createMailbox;
