import createMultipart from "./replies/multipart.mjs";
import requireTeam from "./require-team.mjs";
import MailApiError from "./error.mjs";

function createReplies(requestJson) {
  async function submit(id, body) {
    await requireTeam(requestJson);
    try {
      return await requestJson(`/api/v1/messages/${id}/reply`, { method: "POST", body });
    } catch (error) {
      if (error instanceof MailApiError) throw error;
      throw new MailApiError(0, {
        error: {
          code: "reply_uncertain",
          message: "The client could not verify the reply outcome.",
        },
        request_id: error?.requestId ?? error?.request_id,
      });
    }
  }

  function validate(id, key, once, source) {
    if (typeof id !== "string" || !/^\d+$/u.test(id))
      throw new TypeError("id must be a decimal string");
    if (typeof key !== "string" || !key.trim())
      throw new TypeError("idempotencyKey must be a non-empty string");
    if (typeof once !== "boolean") throw new TypeError("once must be a boolean");
    if (source !== undefined && source !== id)
      throw new TypeError("replyToMessageId must match id");
  }

  const replies = {
    send(body) {
      if (body.once !== undefined || body.confirmationToken !== undefined)
        return replies.reply(body.replyToMessageId, body);
      if (typeof body.replyToMessageId === "number" || typeof body.forwardMessageId === "number")
        throw new TypeError("Use a string ID.");
      return requestJson("/api/send", { method: "POST", body });
    },
    ...createMultipart({ requestJson, validate, submit }),
    reply(id, fields) {
      const body = { ...fields };
      validate(id, body.idempotencyKey, body.once, body.replyToMessageId);
      return submit(id, body);
    },
  };
  return replies;
}

export default createReplies;
