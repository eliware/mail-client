function createSubmission({ json, unsupported }) {
  function send(message) {
    if (message instanceof FormData) throw new TypeError("Use sendMultipart for FormData.");
    if (message.once !== undefined || message.confirmationToken !== undefined) return unsupported();
    const body = JSON.parse(JSON.stringify(message));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new TypeError("Use a JSON object for send.");
    }
    if (body.once !== undefined || body.confirmationToken !== undefined) return unsupported();
    if (typeof body.replyToMessageId === "number" || typeof body.forwardMessageId === "number") {
      throw new TypeError("Use a string ID.");
    }
    return json("POST", "/api/send", body);
  }

  function sendMultipart(form) {
    const body = new FormData();
    for (const [name, value] of form) {
      if (name === "once" || name === "confirmationToken") return unsupported();
      body.append(name, value);
    }
    return json("POST", "/api/send-multipart", body);
  }

  return { send, sendMultipart, reply: unsupported, replyMultipart: unsupported };
}

export default createSubmission;
