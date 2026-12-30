import { expect, test } from "@jest/globals";
import browser from "../../../src/index.browser.mjs";
import node from "../../../src/index.mjs";
import { envelope, fixture } from "../../../test-fixtures/mailbox.mjs";
const id = "12345678901234567890";
const next = "12345678901234567889";
const time = "2026-12-30T00:00:00.123456Z";
const row = {
  message_id: id,
  origin: "unknown",
  from: "sender@example.test",
  envelope_sender: null,
  reply_to: null,
  dmarc: "unknown",
  flags: [],
  to: ["one@example.test", "two@example.test"],
  cc: [],
  received_at: time,
};
const replies = [{ outbound_id: next, status: "sent" }];
for (const [name, entry] of Object.entries({ node, browser })) {
  test(name + " inspects mail and previews without sending", async () => {
    const inspect = { message: row, attachments: [{ name: "file" }], replies };
    const webhooks = [{ status: "pending", attempts: 0 }];
    const body = { to: row.to };
    const preview = { ...body, warnings: [], subject: "Test" };
    const { client, fetchImpl } = fixture(entry, () => envelope(preview));
    const api = client.messages;
    for (const method of [
      api.inspectMessage,
      api.getReplies,
      api.getWebhookStatus,
      api.previewReply,
    ]) {
      expect(() => method(42)).toThrow(TypeError);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
    fetchImpl
      .mockResolvedValueOnce(envelope(inspect))
      .mockResolvedValueOnce(envelope({ replies }))
      .mockResolvedValueOnce(envelope({ webhooks }));
    expect((await api.inspectMessage(id)).data).toEqual(inspect);
    expect((await api.getReplies(id, { before: time, beforeId: next })).data.replies).toEqual(
      replies,
    );
    expect((await api.getWebhookStatus(id)).data.webhooks).toEqual(webhooks);
    expect((await api.previewReply(id, body)).data).toEqual(preview);
    await api.previewReply(id);
    expect(
      fetchImpl.mock.calls.map(([url, options]) => [options.method, new URL(String(url)).pathname]),
    ).toEqual(
      ["inspect", "replies", "webhook-status", "preview", "preview"].map((route) => [
        route === "preview" ? "POST" : "GET",
        "/api/messages/" + id + "/" + route,
      ]),
    );
    expect(JSON.parse(fetchImpl.mock.calls[3][1].body)).toEqual(body);
    expect(new URL(String(fetchImpl.mock.calls[1][0])).searchParams.get("beforeId")).toBe(next);
  });
  test(name + " retains filters across tied pages and rejects silent downgrades", async () => {
    const { client, fetchImpl } = fixture(entry, (url) => {
      const params = url.searchParams;
      const message_id = params.has("beforeId") ? next : id;
      return envelope({
        messages: [{ ...row, message_id }],
        includeDeleted: params.get("includeDeleted") === "true",
      });
    });
    for (const api of [client.messages, client.sent]) {
      const filters = { since: time, from: row.from, limit: 1, includeDeleted: true };
      const first = (await api.list(filters)).data.messages[0];
      const second = await api.list({
        ...filters,
        before: first.received_at,
        beforeId: first.message_id,
      });
      expect(second.data.messages[0].message_id).toBe(next);
      const query = new URL(String(fetchImpl.mock.calls.at(-1)[0])).searchParams;
      expect(Object.fromEntries(query)).toEqual({
        ...filters,
        limit: "1",
        includeDeleted: "true",
        before: time,
        beforeId: id,
      });
      await api.list({ after: time, afterId: next });
      expect(new URL(String(fetchImpl.mock.calls.at(-1)[0])).searchParams.get("afterId")).toBe(
        next,
      );
      await expect(api.list({ beforeId: 42 })).rejects.toThrow(TypeError);
      await api.get(id, { includeDeleted: true });
      expect(() => api.get(42, { includeDeleted: true })).toThrow(TypeError);
      fetchImpl.mockResolvedValueOnce(envelope({}));
      await expect(api.list(filters)).rejects.toMatchObject({
        code: "RETAINED_READ_UNSUPPORTED",
        requestId: "fixture",
      });
    }
  });
  test(name + " reports unavailable routes without fallback", async () => {
    const { client, fetchImpl } = fixture(entry, () =>
      Response.json({ error: { code: "UNAVAILABLE" } }, { status: 404 }),
    );
    const api = client.messages;
    for (const method of [
      api.inspectMessage,
      api.getReplies,
      api.getWebhookStatus,
      api.previewReply,
    ]) {
      await expect(method(id)).rejects.toMatchObject({ status: 404, code: "UNAVAILABLE" });
    }
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });
}

for (const [name, entry] of Object.entries({ node, browser })) {
  test(name + " rejects unavailable team operations without issuing requests", async () => {
    const { client, fetchImpl } = fixture(entry, () => envelope({}));
    const api = client.messages;
    const error = { code: "unsupported_action", status: 501 };
    for (const method of [api.verifyMessage, api.resolveMessage, api.getReplyStatus]) {
      expect(() => method(42)).toThrow(TypeError);
      await expect(method(id)).rejects.toMatchObject(error);
    }
    for (const group of [client.inbox, api])
      await expect(group.list({ queue: "open" })).rejects.toMatchObject(error);
    await expect(api.inspectMessage(id, { historyCursor: "fixture" })).rejects.toMatchObject(error);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
}

test("keeps published inspection and webhook fields without inventing team history", async () => {
  const { client, fetchImpl } = fixture(browser, () => envelope({}));
  const inspect = { history: [], message: row };
  const legacy = { state: "sent", requestCount: null };
  const current = { status: "retrying", attempts: 2 };
  fetchImpl
    .mockResolvedValueOnce(envelope({ inspect }))
    .mockResolvedValueOnce(envelope({ message: row, replies: [], attachments: [] }))
    .mockResolvedValueOnce(envelope({ webhooks: [legacy, current] }));
  expect((await client.messages.inspectMessage(id, {})).data.inspect).toEqual(inspect);
  const result = await client.messages.inspectMessage(id, { historyCursor: undefined });
  expect(() => result.data.inspect).toThrow(
    expect.objectContaining({ code: "unsupported_action", requestId: "fixture" }),
  );
  const { data } = await client.messages.getWebhookStatus(id);
  expect(data.webhooks[0]).toEqual(legacy);
  expect(data.webhooks[1].requestCount).toBe(2);
  expect(data.webhooks[1].state).toBe("retrying");
  expect(JSON.stringify(data.webhooks)).toBe(JSON.stringify([legacy, current]));
});
