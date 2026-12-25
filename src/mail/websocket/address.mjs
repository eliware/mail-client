function socketUrl(baseUrl, cursor, consumerId) {
  const url = new URL("/ws", baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  if (consumerId !== undefined) {
    url.searchParams.set("consumer_id", consumerId);
  } else if (cursor !== null) {
    url.searchParams.set("after", cursor);
  }
  return url.toString();
}

export default socketUrl;
