import MailApiError from "./error.mjs";

const used = new WeakSet();

function single(form, name) {
  const values = form.getAll(name);
  if (values.length > 1) throw new TypeError(`Duplicate field: ${name}`);
  return values[0];
}

function createReplies(requestJson) {
  async function submit(id, body) {
    const status = await requestJson("/api/status");
    if (status.data?.capabilities?.teamMailV1 !== true) {
      throw new MailApiError(501, {
        error: {
          code: "unsupported_action",
          message: "The server does not support guarded replies.",
        },
        request_id: status.request_id,
      });
    }
    try {
      return await requestJson(`/api/v1/messages/${id}/reply`, { method: "POST", body });
    } catch (error) {
      if (error instanceof MailApiError) throw error;
      throw new MailApiError(0, {
        error: {
          code: "reply_uncertain",
          message: "The client could not verify the reply outcome.",
        },
        request_id: error.requestId,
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

  return {
    reply(id, fields) {
      const body = { ...fields };
      validate(id, body.idempotencyKey, body.once, body.replyToMessageId);
      return submit(id, body);
    },
    replyMultipart(id, form) {
      const once = single(form, "once");
      validate(
        id,
        single(form, "idempotencyKey"),
        ["true", "false"].includes(once) ? once === "true" : undefined,
        single(form, "replyToMessageId"),
      );
      single(form, "confirmationToken");
      const body = new FormData();
      const files = [];
      for (const [name, value] of form) {
        if (typeof value !== "string") {
          if (used.has(value)) throw new TypeError("Supply a new attachment for each reply.");
          files.push(value);
        }
        body.append(name, value);
      }
      for (const file of files) used.add(file);
      return submit(id, body);
    },
  };
}

export default createReplies;
