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
