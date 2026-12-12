import { expect, jest, test } from "@jest/globals";
import createEventConnection from "../../../../src/mail/event/connection.mjs";
import createEventConnectionState from "../../../../src/mail/event/connection/state.mjs";
import { FakeSocket } from "../../../../test-fixtures/fake-socket.mjs";

test("reports state changes without letting observer errors interrupt the connection", () => {
  const onState = jest.fn();
  const onError = jest.fn();
  const settleReady = jest.fn();
  const lifecycle = createEventConnectionState({ onState, onError, settleReady });

  expect(lifecycle.state).toBe("connecting");
  lifecycle.transition("reconnecting", { attempt: 1, retryDelayMs: 10 });
  lifecycle.transition("reconnecting", { attempt: 2 });
  lifecycle.transition("authenticated");

  expect(lifecycle.state).toBe("authenticated");
  expect(onState).toHaveBeenCalledTimes(2);
  expect(onState).toHaveBeenNthCalledWith(1, {
    state: "reconnecting",
    previousState: "connecting",
    attempt: 1,
    retryDelayMs: 10,
  });
  expect(onState).toHaveBeenNthCalledWith(2, {
    state: "authenticated",
    previousState: "reconnecting",
  });

  const failing = createEventConnectionState({
    onState: () => {
      throw new Error("observer failed");
    },
    onError: jest.fn(),
    settleReady: jest.fn(),
  });
  expect(() => failing.transition("closed")).not.toThrow();
  expect(failing.state).toBe("closed");

  const terminal = createEventConnectionState({
    onState: jest.fn(),
    onError: jest.fn(),
    settleReady: jest.fn(),
  });
  terminal.fail(new Error("connection failed"));
  terminal.transition("authenticated");
  expect(terminal.state).toBe("failed");
  terminal.transition("closed");
  expect(terminal.state).toBe("closed");
});

test("exposes reconnect state changes while ready remains an initial-authentication promise", async () => {
  jest.useFakeTimers();
  FakeSocket.instances = [];
  const onState = jest.fn();
  const connection = createEventConnection({
    baseUrl: "https://mail.test",
    getAccessToken: () => "test-value",
    WebSocketImpl: FakeSocket,
    onEvent: jest.fn(),
    onState,
    retryDelayMs: 10,
  });
  await Promise.resolve();
  const [socket] = FakeSocket.instances;
  expect(connection.state).toBe("connecting");
  socket.emit("open");
  socket.emit("message", { data: '{"type":"authenticated"}' });
  await connection.ready;
  expect(connection.state).toBe("authenticated");
  socket.emit("close", { code: 1006 });
  expect(connection.state).toBe("reconnecting");
  expect(onState).toHaveBeenLastCalledWith(
    expect.objectContaining({
      state: "reconnecting",
      previousState: "authenticated",
      closeCode: 1006,
      retryDelayMs: 10,
      attempt: 1,
    }),
  );
  await jest.advanceTimersByTimeAsync(10);
  expect(connection.state).toBe("connecting");
  FakeSocket.instances[1].emit("open");
  FakeSocket.instances[1].emit("message", { data: '{"type":"authenticated"}' });
  expect(connection.state).toBe("authenticated");
  connection.close();
  expect(connection.state).toBe("closed");
  jest.useRealTimers();
});
