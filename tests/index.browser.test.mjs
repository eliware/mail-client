import { expect, jest, test } from "@jest/globals";
import mailClient from "../src/index.browser.mjs";

const { createMailClient } = mailClient;

test("exports a browser entry without a Node logger dependency", async () => {
  const fetchImpl = jest.fn(async () => new Response("{}", { status: 200 }));
  const client = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "temporary-token",
    fetchImpl,
  });

  await expect(client.request("/api/status")).resolves.toBeInstanceOf(Response);
  await client.messages.verifyMessage("6000000000000000001");
  await client.messages.inspectMessage("6000000000000000001", { after: "cursor", limit: 5 });
  await client.messages.getReplyStatus("6000000000000000001");
  await client.messages.getWebhookStatus("6000000000000000001");
  await client.messages.previewReply("6000000000000000001", { text: "reply" });
  await client.messages.resolveMessage("6000000000000000001", { resolution: "done" });
  await client.inbox.list({ queue: "open" });
  expect(fetchImpl).toHaveBeenCalledTimes(8);
  expect(new URL(String(fetchImpl.mock.calls[1][0])).pathname).toBe(
    "/api/messages/6000000000000000001/verify",
  );
  expect(fetchImpl.mock.calls[1][1].method).toBe("GET");
});
