import { expect, jest, test } from "@jest/globals";
import createMessageMethods from "../../../src/mail/api/messages.mjs";

test("verifies a decimal string message ID without losing precision", async () => {
  const requestJson = jest.fn(async (path) => ({ path }));
  const messages = createMessageMethods({
    teamRequest: requestJson,
    json: jest.fn(),
    withQuery: jest.fn(),
    validateDiscordIds: jest.fn(),
  });
  await expect(messages.verifyMessage("6000000000000000001")).resolves.toEqual({
    path: "/api/messages/6000000000000000001/verify",
  });
  expect(() => messages.verifyMessage(1)).toThrow("id must be a decimal string");
  expect(requestJson).toHaveBeenCalledTimes(1);
});

test("maps message inspection, status, preview, and resolution methods", async () => {
  const requestJson = jest.fn(async (path, options) => ({ path, options }));
  const messages = createMessageMethods({
    teamRequest: requestJson,
    json: (method, path, body) => requestJson(path, { method, body }),
    withQuery: (path, options) => `${path}?historyCursor=${options.historyCursor}`,
    validateDiscordIds: jest.fn(),
  });
  await messages.inspectMessage("6000000000000000001", { historyCursor: "cursor" });
  await messages.getReplyStatus("6000000000000000001");
  await messages.getWebhookStatus("6000000000000000001");
  await messages.previewReply("6000000000000000001", { text: "hello" });
  await messages.resolveMessage("6000000000000000001", { resolution: "done" });
  expect(requestJson.mock.calls.map(([path, options]) => [path, options?.method])).toEqual([
    ["/api/messages/6000000000000000001/inspect?historyCursor=cursor", undefined],
    ["/api/messages/6000000000000000001/reply-status", undefined],
    ["/api/messages/6000000000000000001/webhook-status", undefined],
    ["/api/messages/6000000000000000001/preview", "POST"],
    ["/api/messages/6000000000000000001/resolve", "POST"],
  ]);
});
