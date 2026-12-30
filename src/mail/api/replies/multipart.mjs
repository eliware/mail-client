const used = new WeakSet();

function single(form, name) {
  const values = form.getAll(name);
  if (values.length > 1) throw new TypeError(`Duplicate field: ${name}`);
  return values[0];
}

export default function createMultipart({ requestJson, validate, submit }) {
  const multipart = {
    sendMultipart(body) {
      if (body.has("once") || body.has("confirmationToken"))
        return multipart.replyMultipart(single(body, "replyToMessageId"), body);
      return requestJson("/api/send-multipart", { method: "POST", body });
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
  return multipart;
}
