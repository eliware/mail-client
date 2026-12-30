import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import createMailClient from "../../src/mail/client.mjs";
import { FakeSocket } from "../../test-fixtures/fake-socket.mjs";

test("validates the default client and event options", () => {
  expect(() => createMailClient()).toThrow("baseUrl must be a valid URL");
  const client = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "server-token",
  });
  expect(() => client.connectEvents()).toThrow("onEvent must be a function");
});

const id = "18446744073709551615";
const reply = {
  event_type: "reply.updated",
  event_id: "18446744073709551614",
  cursor: "901",
  payload: { message_id: id, revision: 7 },
};
function fixture() {
  const fetchImpl = jest.fn(async () =>
    Response.json({
      data: { capabilities: { teamMailV1: true }, events: [reply] },
      request_id: "fixture",
    }),
  );
  const client = createMailClient({
    baseUrl: "https://mail.test",
    getAccessToken: () => "fixture",
    fetchImpl,
    WebSocketImpl: FakeSocket,
  });
  return { client, fetchImpl };
}

beforeEach(() => {
  FakeSocket.instances = [];
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

function emit(socket, event) {
  socket.emit("message", { data: JSON.stringify(event) });
}
async function authenticate(socket) {
  socket.emit("open");
  emit(socket, { type: "authenticated" });
  await jest.advanceTimersByTimeAsync(0);
}

test("reads reply updates only by request and leaves HTTP acknowledgments to callers", async () => {
  const { client, fetchImpl } = fixture();
  const result = await client.events.read({ after: "900", teamMailV1: true });
  expect(result.data.events).toEqual([reply]);
  await client.events.read({ consumerId: "other", teamMailV1: false });
  expect(fetchImpl.mock.calls.map(([url]) => url.search)).toEqual([
    "?after=900&teamMailV1=true",
    "?consumer_id=other",
  ]);
});

test("waits for consumer work across reconnect and skips the repeated reply", async () => {
  const { client, fetchImpl } = fixture();
  const work = Promise.withResolvers();
  const onEvent = jest.fn(() => work.promise);
  const connection = client.connectEvents({
    consumerId: "view",
    teamMailV1: true,
    onEvent,
    retryDelayMs: 1,
  });
  await jest.advanceTimersByTimeAsync(0);
  const first = FakeSocket.instances[0];
  await authenticate(first);
  emit(first, reply);
  first.emit("close", { code: 1006 });
  await jest.advanceTimersByTimeAsync(1);
  const second = FakeSocket.instances[1];
  expect(second.url).toBe("wss://mail.test/ws?consumer_id=view&teamMailV1=true");
  await authenticate(second);
  emit(second, reply);
  expect(onEvent).toHaveBeenCalledWith(reply);
  expect(connection.cursor).toBeNull();
  expect(fetchImpl).not.toHaveBeenCalled();
  work.resolve();
  await jest.advanceTimersByTimeAsync(0);
  expect(onEvent).toHaveBeenCalledTimes(1);
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  const [[url, options]] = fetchImpl.mock.calls;
  expect(url.pathname).toBe("/api/events/ack");
  expect(JSON.parse(options.body)).toEqual({ consumer_id: "view", cursor: "901" });
  expect(connection.cursor).toBe("901");
  const next = {
    ...reply,
    event_id: id,
    cursor: "902",
    payload: { message_id: id, revision: 8 },
  };
  emit(second, next);
  await jest.advanceTimersByTimeAsync(0);
  expect(onEvent).toHaveBeenLastCalledWith(next);
  expect(connection.cursor).toBe("902");
  connection.close();
});

test.each([
  ["messages", "message.deleted", "message_id"],
  ["sent", "outbound.deleted", "outbound_id"],
])(
  "keeps resolution separate from %s deletion during replay",
  async (collection, event_type, key) => {
    const { client, fetchImpl } = fixture();
    const visible = new Set([id]);
    const onEvent = jest.fn((event) => {
      if (event.event_type === event_type) visible.delete(event.payload[key]);
    });
    const connection = client.connectEvents({ after: "900", onEvent, retryDelayMs: 1 });
    await jest.advanceTimersByTimeAsync(0);
    const first = FakeSocket.instances[0];
    await authenticate(first);
    await client.messages.resolveMessage(id, {});
    expect(visible.has(id)).toBe(true);
    expect(onEvent).not.toHaveBeenCalled();
    await client[collection].delete(id);
    expect(fetchImpl.mock.calls.map(([url, options]) => [options.method, url.pathname])).toEqual([
      ["GET", "/api/status"],
      ["POST", `/api/messages/${id}/resolve`],
      ["DELETE", `/api/${collection}/${id}`],
    ]);
    first.emit("close", { code: 1006 });
    await jest.advanceTimersByTimeAsync(1);
    const second = FakeSocket.instances[1];
    expect(second.url).toBe("wss://mail.test/ws?after=900");
    await authenticate(second);
    const event = { event_type, event_id: id, cursor: "902", payload: { [key]: id } };
    emit(second, event);
    emit(second, event);
    await jest.advanceTimersByTimeAsync(0);
    expect(visible.size).toBe(0);
    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith(event);
    expect(connection.cursor).toBe("902");
    connection.close();
  },
);
