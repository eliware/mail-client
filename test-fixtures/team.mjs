import { expect, jest } from "@jest/globals";

const id = "18446744073709551615";
const root = `/api/messages/${id}`;
const route = `/api/v1/messages/${id}/reply`;
const fields = { text: "test", once: true, idempotencyKey: "stable" };
export default async function checkTeam(entry) {
  const calls = [];
  let enabled = true;
  let response;
  const fetchImpl = jest.fn(async (url, options) => {
    calls.push([options.method, url.pathname + url.search]);
    if (url.pathname === "/api/status")
      return Response.json({ data: enabled ? { capabilities: { teamMailV1: true } } : {} });
    return response();
  });
  const client = entry.createMailClient({
    baseUrl: "https://mail.test",
    fetchImpl,
    getAccessToken: () => "fixture",
    logger: { debug: jest.fn(), error: jest.fn(), warn: jest.fn() },
  });
  const m = client.messages;
  expect(() => m.get(1)).toThrow(TypeError);
  expect(() => client.sent.delete(1)).toThrow(TypeError);
  expect(() => m.verifyMessage(1)).toThrow(TypeError);
  expect(calls).toHaveLength(0);
  const verification = { status: "unknown", flags: ["automated"] };
  const webhooks = [{ requestCount: null, state: "unknown" }];
  for (const [method, path, run, data] of [
    ["GET", root + "/verify", () => m.verifyMessage(id), { verification }],
    [
      "GET",
      root + "/inspect?historyCursor=a%2Bb",
      () => m.inspectMessage(id, { historyCursor: "a+b" }),
      { inspect: { message: { message_id: id }, verification, cursors: { history: "next" } } },
    ],
    [
      "GET",
      root + "/reply-status",
      () => m.getReplyStatus(id),
      { alreadyReplied: true, replies: [] },
    ],
    ["GET", root + "/webhook-status", () => m.getWebhookStatus(id), { webhooks }],
    [
      "POST",
      root + "/preview",
      () => m.previewReply(id, { from: "a@example.test", text: "test" }),
      { confirmationToken: "preview" },
    ],
    ["POST", root + "/resolve", () => m.resolveMessage(id, {}), { resolvedAt: "2026-12-30" }],
    ["GET", "/api/inbox?queue=open", () => client.inbox.list({ queue: "open" }), {}],
    ["GET", "/api/messages?queue=open", () => m.list({ queue: "open" }), {}],
  ]) {
    const envelope = { data, request_id: "fixture" };
    response = () => Response.json(envelope);
    await expect(run()).resolves.toEqual(envelope);
    expect(calls.splice(0)).toEqual([
      ["GET", "/api/status"],
      [method, path],
    ]);
  }
  const fail = (status, code) => () =>
    Response.json({ error: { code }, request_id: "error" }, { status });
  response = fail(403, "resolution_denied");
  await expect(m.resolveMessage(id, {})).rejects.toMatchObject({
    status: 403,
    code: "resolution_denied",
    requestId: "error",
  });
  calls.length = 0;
  for (const multipart of [false, true]) {
    const submit = () => {
      if (!multipart) return client.reply(id, fields);
      const form = new FormData();
      for (const [key, value] of Object.entries(fields)) form.append(key, value);
      form.append("attachments", new Blob(["test"]), "fixture.txt");
      return client.replyMultipart(id, form);
    };
    for (const [status, code] of [
      [404, "unsupported_action"],
      [409, "already_replied"],
      [409, "key_conflict"],
      [409, "preview_changed"],
    ]) {
      response = fail(status, code);
      await expect(submit()).rejects.toMatchObject({ status, code, requestId: "error" });
      expect(calls.splice(0)).toEqual([
        ["GET", "/api/status"],
        ["POST", route],
      ]);
    }
    response = () => new Response("{", { status: 202, headers: { "x-request-id": "partial" } });
    await expect(submit()).rejects.toMatchObject({ code: "reply_uncertain", requestId: "partial" });
    expect(calls.splice(0)).toEqual([
      ["GET", "/api/status"],
      ["POST", route],
    ]);
    response = () => {
      throw new TypeError("lost");
    };
    await expect(submit()).rejects.toMatchObject({ code: "reply_uncertain" });
    expect(calls.splice(0)).toEqual([
      ["GET", "/api/status"],
      ["POST", route],
    ]);
  }
  enabled = false;
  await expect(m.verifyMessage(id)).rejects.toMatchObject({ code: "unsupported_action" });
  await expect(m.list({ queue: "open" })).rejects.toMatchObject({ code: "unsupported_action" });
  expect(calls.splice(0)).toEqual([
    ["GET", "/api/status"],
    ["GET", "/api/status"],
  ]);
  response = () => Response.json({ data: {} });
  await m.list();
  await m.get(id);
  await m.delete(id);
  expect(calls).toEqual([
    ["GET", "/api/messages"],
    ["GET", root],
    ["DELETE", root],
  ]);
}
