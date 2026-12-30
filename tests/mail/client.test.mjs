import { FakeSocket } from "../../test-fixtures/fake-socket.mjs";
import { expect, jest, afterEach, test } from "@jest/globals";
import createMailClient from "../../src/mail/client.mjs";

test("validates the default client and event options", () => {
  expect(() => createMailClient()).toThrow("baseUrl must be a valid URL");
  const client = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "server-token",
  });
  expect(() => client.connectEvents()).toThrow("onEvent must be a function");
});

afterEach(() => jest.useRealTimers());
async function connect(options) {
  const client = createMailClient({
    baseUrl: "https://mail.test",
    getAccessToken: () => "fixture",
    WebSocketImpl: FakeSocket,
  });
  const connection = client.connectEvents(options);
  await Promise.resolve();
  return { connection, socket: FakeSocket.instances.at(-1) };
}

test("replays reply and deletion notices after reconnect and handler failure", async () => {
  jest.useFakeTimers();
  const payload = { message_id: "12345678901234567890", outbound_id: "12345678901234567891" };
  const onEvent = jest.fn();
  const { connection, socket } = await connect({
    onEvent,
    teamMailV1: true,
    autoReconnect: true,
    retryDelayMs: 10,
  });
  function authenticate(target) {
    target.emit("open");
    target.emit("message", { data: '{"type":"authenticated"}' });
  }
  async function deliver(target, event_type, event_id) {
    target.emit("message", { data: JSON.stringify({ event_type, event_id, payload }) });
    await jest.advanceTimersByTimeAsync(0);
  }
  authenticate(socket);
  await connection.ready;
  await deliver(socket, "message.created", "11");
  socket.close(1006);
  await jest.advanceTimersByTimeAsync(10);
  const second = FakeSocket.instances.at(-1);
  expect(second.url).toContain("after=11&teamMailV1=true");
  authenticate(second);
  await deliver(second, "message.created", "11");
  onEvent.mockRejectedValueOnce(new Error("fixture"));
  await deliver(second, "reply.updated", "12");
  expect(connection.cursor).toBe("11");
  expect(connection.state).toBe("failed");
  const replay = await connect({ onEvent, after: connection.cursor });
  authenticate(replay.socket);
  await replay.connection.ready;
  await deliver(replay.socket, "reply.updated", "12");
  await deliver(replay.socket, "reply.updated", "12");
  await deliver(replay.socket, "message.deleted", "13");
  await deliver(replay.socket, "outbound.deleted", "14");
  expect(onEvent.mock.calls.map(([event]) => event.event_type)).toEqual([
    "message.created",
    "reply.updated",
    "reply.updated",
    "message.deleted",
    "outbound.deleted",
  ]);
  expect(onEvent.mock.calls[2][0].payload).toEqual(payload);
  expect(replay.connection.cursor).toBe("14");
  replay.connection.close();
});
