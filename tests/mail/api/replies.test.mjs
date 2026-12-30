import { expect, jest, test } from "@jest/globals";
import createReplies from "../../../src/mail/api/replies.mjs";
import nodeClient from "../../../src/index.mjs";
import browserClient from "../../../src/index.browser.mjs";

const id = "18446744073709551615";
const status = { data: { capabilities: { teamMailV1: true } } };
const fields = {
  text: "Hello",
  replyMode: "reply-all",
  replyToMessageId: id,
  once: true,
  idempotencyKey: "stable",
  confirmationToken: "confirmed",
};
function form() {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  data.append("attachments", new Blob(["fixture"]), "sample.txt");
  return data;
}

test.each([nodeClient, browserClient])(
  "guards a multipart reply and preserves its fields in client %#",
  async ({ createMailClient }) => {
    const result = { data: { outboundId: id }, request_id: "test" };
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(Response.json(status))
      .mockResolvedValueOnce(Response.json(result, { status: 202 }));
    const client = createMailClient({
      baseUrl: "https://mail.example.test",
      getAccessToken: () => "fixture",
      fetchImpl,
    });
    const data = form();
    await expect(client.replyMultipart(id, data)).resolves.toEqual(result);
    const [[first, get], [url, post]] = fetchImpl.mock.calls;
    expect(first.pathname).toBe("/api/status");
    expect(get.method).toBe("GET");
    expect(url.pathname).toBe(`/api/v1/messages/${id}/reply`);
    expect(post.method).toBe("POST");
    expect(post.headers.has("content-type")).toBe(false);
    for (const [name, value] of Object.entries(fields))
      expect(post.body.get(name)).toBe(String(value));
    expect(await post.body.get("attachments").text()).toBe("fixture");
    expect(() => client.replyMultipart(id, data)).toThrow("new attachment");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  },
);

test("rejects invalid guards before transport", () => {
  const request = jest.fn();
  const api = createReplies(request);
  expect(() => api.reply(1, fields)).toThrow("decimal");
  expect(() => api.reply("x", fields)).toThrow("decimal");
  expect(() => api.reply(id, {})).toThrow("idempotencyKey");
  expect(() => api.reply(id, { ...fields, idempotencyKey: " " })).toThrow("idempotencyKey");
  expect(() => api.reply(id, { ...fields, once: 1 })).toThrow("boolean");
  expect(() => api.reply("1", fields)).toThrow("match");
  expect(() => api.replyMultipart(1, form())).toThrow("decimal");
  const data = form();
  data.set("once", "1");
  expect(() => api.replyMultipart(id, data)).toThrow("boolean");
  data.append("once", "true");
  expect(() => api.replyMultipart(id, data)).toThrow("Duplicate");
  expect(request).not.toHaveBeenCalled();
});

test("requires explicit capability support before either submission", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ data: { capabilities: { teamMailV1: false } } });
  const api = createReplies(request);
  await expect(api.reply(id, fields)).rejects.toMatchObject({ code: "unsupported_action" });
  await expect(api.replyMultipart(id, form())).rejects.toMatchObject({
    code: "unsupported_action",
  });
  expect(request.mock.calls).toEqual([["/api/status"], ["/api/status"]]);
});

test("keeps the key after loss and never retries through another route", async () => {
  const failure = new nodeClient.MailApiError(404, { error: { code: "unsupported_action" } });
  const request = jest
    .fn()
    .mockResolvedValueOnce(status)
    .mockRejectedValueOnce(Object.assign(new Error("lost"), { requestId: "r1" }))
    .mockResolvedValueOnce(status)
    .mockRejectedValueOnce(failure);
  const api = createReplies(request);
  const data = form();
  await expect(api.replyMultipart(id, data)).rejects.toMatchObject({
    code: "reply_uncertain",
    requestId: "r1",
  });
  expect(() => api.replyMultipart(id, data)).toThrow("new attachment");
  const fresh = form();
  await expect(api.replyMultipart(id, fresh)).rejects.toBe(failure);
  expect(
    request.mock.calls.map(([path, options]) => [path, options?.body.get("idempotencyKey")]),
  ).toEqual([
    ["/api/status", undefined],
    [`/api/v1/messages/${id}/reply`, "stable"],
    ["/api/status", undefined],
    [`/api/v1/messages/${id}/reply`, "stable"],
  ]);
});

test("routes guard fields on both send methods through the versioned endpoint", async () => {
  const request = jest.fn().mockResolvedValue(status);
  const api = createReplies(request);
  expect(() => api.send({ replyToMessageId: 1 })).toThrow(TypeError);
  expect(() => api.send({ forwardMessageId: 1 })).toThrow(TypeError);
  expect(() => api.send({ confirmationToken: "test" })).toThrow(TypeError);
  const incomplete = new FormData();
  incomplete.set("confirmationToken", "test");
  expect(() => api.sendMultipart(incomplete)).toThrow(TypeError);
  await api.send(fields);
  await api.sendMultipart(form());
  expect(request.mock.calls.map(([path]) => path)).toEqual([
    "/api/status",
    `/api/v1/messages/${id}/reply`,
    "/api/status",
    `/api/v1/messages/${id}/reply`,
  ]);
});

test("keeps an envelope ID when the transport rejects a reply", async () => {
  const request = jest
    .fn()
    .mockResolvedValueOnce(status)
    .mockRejectedValueOnce({ request_id: "r2" });
  await expect(createReplies(request).reply(id, fields)).rejects.toMatchObject({
    code: "reply_uncertain",
    requestId: "r2",
  });
});

test("keeps ordinary send routes when only a key or source ID is present", async () => {
  const request = jest.fn();
  const api = createReplies(request);
  for (const body of [{ idempotencyKey: "stable" }, { replyToMessageId: id }]) {
    const data = new FormData();
    for (const [name, value] of Object.entries(body)) data.set(name, value);
    await api.send(body);
    await api.sendMultipart(data);
    expect(request.mock.calls.splice(0)).toEqual([
      ["/api/send", { method: "POST", body }],
      ["/api/send-multipart", { method: "POST", body: data }],
    ]);
  }
});
