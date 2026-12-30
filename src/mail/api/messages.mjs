function itemPath(id, suffix = "") {
  if (typeof id !== "string" || id.length === 0) {
    throw new TypeError("id must be a non-empty string");
  }
  return `/api/messages/${encodeURIComponent(String(id))}${suffix}`;
}

function decimalMessagePath(id, suffix) {
  if (typeof id !== "string" || !/^\d+$/u.test(id)) {
    throw new TypeError("id must be a decimal string");
  }
  return itemPath(id, suffix);
}

function createMessageMethods({
  requestJson,
  json,
  withQuery,
  validateDiscordIds,
  teamRequest,
  list,
}) {
  return {
    list: (filters) => list("/api/messages", filters),
    unreadCount: () => requestJson("/api/messages/unread-count"),
    get: (id) => requestJson(itemPath(id)),
    headers: (id) => requestJson(itemPath(id, "/headers")),
    thread: (id) => requestJson(itemPath(id, "/thread")),
    update: (id, changes) => json("PATCH", itemPath(id), changes),
    delete: (id) => json("DELETE", itemPath(id)),
    verifyMessage: (id) => teamRequest(decimalMessagePath(id, "/verify")),
    inspectMessage: (id, options) =>
      teamRequest(withQuery(decimalMessagePath(id, "/inspect"), options)),
    getReplyStatus: (id) => teamRequest(decimalMessagePath(id, "/reply-status")),
    getWebhookStatus: (id) => teamRequest(decimalMessagePath(id, "/webhook-status")),
    previewReply: (id, input) =>
      teamRequest(decimalMessagePath(id, "/preview"), { method: "POST", body: input }),
    resolveMessage: (id, input) =>
      teamRequest(decimalMessagePath(id, "/resolve"), { method: "POST", body: input }),
    saveDiscordLink: (id, link = {}) => {
      const path = itemPath(id, "/discord-links"),
        { discordChannelId, discordMessageId } = link ?? {};
      validateDiscordIds(discordChannelId, discordMessageId);
      return json("PUT", path, {
        discord_channel_id: discordChannelId,
        discord_message_id: discordMessageId,
      });
    },
  };
}

export default createMessageMethods;
