function itemPath(id, suffix = "") {
  if (id === undefined || id === null || String(id).length === 0) {
    throw new TypeError("id must be a non-empty string or number");
  }
  return `/api/messages/${encodeURIComponent(String(id))}${suffix}`;
}

function decimalMessagePath(id, suffix) {
  if (typeof id !== "string" || !/^\d+$/u.test(id)) {
    throw new TypeError("id must be a decimal string");
  }
  return itemPath(id, suffix);
}

function createMessageMethods({ requestJson, json, withQuery, validateDiscordIds }) {
  return {
    list: (filters) => requestJson(withQuery("/api/messages", filters)),
    unreadCount: () => requestJson("/api/messages/unread-count"),
    get: (id) => requestJson(itemPath(id)),
    headers: (id) => requestJson(itemPath(id, "/headers")),
    thread: (id) => requestJson(itemPath(id, "/thread")),
    update: (id, changes) => json("PATCH", itemPath(id), changes),
    delete: (id) => json("DELETE", itemPath(id)),
    verifyMessage: (id) => requestJson(decimalMessagePath(id, "/verify")),
    inspectMessage: (id, options) =>
      requestJson(withQuery(decimalMessagePath(id, "/inspect"), options)),
    getReplyStatus: (id) => requestJson(decimalMessagePath(id, "/reply-status")),
    getWebhookStatus: (id) => requestJson(decimalMessagePath(id, "/webhook-status")),
    previewReply: (id, input) => json("POST", decimalMessagePath(id, "/preview"), input),
    resolveMessage: (id, input) => json("POST", decimalMessagePath(id, "/resolve"), input),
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
