function socketUrl(baseUrl, cursor, consumerId, teamMailV1) {
  const url = new URL("/ws", baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  if (consumerId !== undefined) {
    url.searchParams.set("consumer_id", consumerId);
  } else if (cursor !== null) {
    url.searchParams.set("after", cursor);
  }
  if (teamMailV1 === true) url.searchParams.set("teamMailV1", "true");
  return url.toString();
}

export default socketUrl;
