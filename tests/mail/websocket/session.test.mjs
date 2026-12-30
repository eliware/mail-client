import { expect, jest, test } from "@jest/globals";
import createWebSocketSession from "../../../src/mail/websocket/session.mjs";

class Socket {
  static current;
  constructor(url) {
    this.url = url;
    this.listeners = new Map();
    this.sent = [];
    Socket.current = this;
  }
  on(name, handler) {
    this.listeners.set(name, handler);
  }
  off() {}
  send(value) {
    this.sent.push(value);
  }
  close(code, reason) {
    if (code !== 1000 && (code < 3000 || code > 4999)) {
      throw new Error("Invalid browser WebSocket close code");
    }
    this.closed = { code, reason };
  }
  emit(name, ...args) {
    this.listeners.get(name)?.(...args);
  }
}

function start(callbacks = {}) {
  const socket = createWebSocketSession({
    url: "wss://mail.test/ws",
    token: "test-value",
    WebSocketImpl: Socket,
    onAuthenticated: jest.fn(),
    onEvent: jest.fn(),
    onClose: jest.fn(),
    onError: jest.fn(),
    ...callbacks,
  });
  return { socket, ...callbacks };
}

test("sends authentication first when the socket opens", () => {
  const session = start();
  session.socket.emit("open");
  expect(JSON.parse(session.socket.sent[0]).type).toBe("authenticate");
});

test("reports socket errors and close events", () => {
  const onError = jest.fn();
  const live = start({ onError });
  live.socket.emit("error", "socket failure");
  expect(onError.mock.calls.at(-1)[0]).toBeInstanceOf(Error);
  const errorValue = new Error("socket failure");
  live.socket.emit("error", errorValue);
  expect(onError.mock.calls.at(-1)[0]).toBe(errorValue);
  const onClose = jest.fn();
  const closeSession = start({ onClose });
  closeSession.socket.emit("close");
  expect(onClose).toHaveBeenCalledWith(1006);
});

test("preserves numeric close codes from Node sockets", () => {
  const onClose = jest.fn();
  const session = start({ onClose });
  session.socket.emit("close", 1008, Buffer.from("authentication failed"));
  expect(onClose).toHaveBeenCalledWith(1008);
  start({ onClose }).socket.emit("close", 1006);
  expect(onClose).toHaveBeenLastCalledWith(1006);
});

test("closes the socket when listener registration fails", () => {
  class FailingSocket extends Socket {
    on(name, handler) {
      if (name === "error") throw new Error("listener setup failed");
      super.on(name, handler);
    }
    close(code, reason) {
      super.close(code, reason);
      this.emit("close", code);
    }
  }
  const onClose = jest.fn();
  expect(() =>
    createWebSocketSession({
      url: "wss://mail.test/ws",
      WebSocketImpl: FailingSocket,
      onClose,
    }),
  ).toThrow("listener setup failed");
  expect(Socket.current.closed.code).toBe(1000);
  expect(onClose).not.toHaveBeenCalled();
});

test("ignores late callbacks from a closed socket", () => {
  const onEvent = jest.fn();
  const onClose = jest.fn();
  const onError = jest.fn();
  const { socket } = start({ onEvent, onClose, onError });
  socket.emit("message", { data: '{"type":"authenticated"}' });
  socket.emit("close", 1006);
  socket.emit("message", { data: '{"event_id":"12345678901234567890"}' });
  socket.emit("open");
  socket.emit("error", new Error("late"));
  socket.emit("close", 1000);
  expect(onEvent).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onError).not.toHaveBeenCalled();
  expect(socket.sent).toHaveLength(0);
});
