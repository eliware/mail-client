import { expect, jest, test } from "@jest/globals";
import mailClient from "../src/index.mjs";

const { createMailClient, MailApiError } = mailClient;

test("exports the public client and error types", async () => {
  const fetchImpl = jest.fn(async () => new Response("{}", { status: 200 }));
  const mail = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "token",
    fetchImpl,
  });

  await expect(mail.request("/api/status")).resolves.toBeInstanceOf(Response);
  expect(new MailApiError(401, null)).toBeInstanceOf(Error);
  await mail.messages.verifyMessage("6000000000000000001");
  await mail.messages.inspectMessage("6000000000000000001", { after: "cursor", limit: 5 });
  await mail.messages.getReplyStatus("6000000000000000001");
  await mail.messages.getWebhookStatus("6000000000000000001");
  await mail.messages.previewReply("6000000000000000001", { text: "reply" });
  await mail.messages.resolveMessage("6000000000000000001", { resolution: "done" });
  await mail.inbox.list({ queue: "open" });
  expect(
    fetchImpl.mock.calls
      .slice(1)
      .map(([url, options]) => [new URL(String(url)).pathname, options.method ?? "GET"]),
  ).toEqual([
    ["/api/messages/6000000000000000001/verify", "GET"],
    ["/api/messages/6000000000000000001/inspect", "GET"],
    ["/api/messages/6000000000000000001/reply-status", "GET"],
    ["/api/messages/6000000000000000001/webhook-status", "GET"],
    ["/api/messages/6000000000000000001/preview", "POST"],
    ["/api/messages/6000000000000000001/resolve", "POST"],
    ["/api/inbox", "GET"],
  ]);
});
