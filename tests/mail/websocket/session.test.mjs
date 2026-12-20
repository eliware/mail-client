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

test("sends authentication first and emits events only after acknowledgement", () => {
  const onAuthenticated = jest.fn();
  const onEvent = jest.fn();
  const session = start({ onAuthenticated, onEvent });
  session.socket.emit("open");
  expect(JSON.parse(session.socket.sent[0]).type).toBe("authenticate");
  session.socket.emit("message", Buffer.from('{"type":"authenticated"}'), false);
  expect(onAuthenticated).toHaveBeenCalledTimes(1);
  session.socket.emit("message", Buffer.from('{"type":"authenticated"}'), false);
  session.socket.emit("message", Buffer.from('{"event_id":"1"}'), false);
  expect(onEvent).toHaveBeenCalledWith({ event_id: "1" });
  expect(onEvent).toHaveBeenCalledTimes(1);
});

test("closes invalid frames and reports socket errors", () => {
  const onError = jest.fn();
  const session = start({ onError });
  session.socket.emit("message", Buffer.from("{}"), true);
  expect(session.socket.closed.code).toBe(4002);
  const invalidJson = start({ onError });
  invalidJson.socket.emit("message", { data: "{" });
  expect(invalidJson.socket.closed.code).toBe(4002);
  const wrongFrame = start({ onError });
  wrongFrame.socket.emit("message", { data: "{}" });
  expect(wrongFrame.socket.closed.code).toBe(4008);
  if (typeof Blob !== "undefined") {
    const binaryBlob = start({ onError });
    binaryBlob.socket.emit("message", { data: new Blob(["{}"]), type: "binary" });
    expect(binaryBlob.socket.closed).toEqual({ code: 4002, reason: "JSON text required" });
  }
  for (const data of [new ArrayBuffer(2), new Uint8Array([123])]) {
    const binaryView = start({ onError });
    binaryView.socket.emit("message", { data });
    expect(binaryView.socket.closed).toEqual({ code: 4002, reason: "JSON text required" });
  }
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
  session.socket.emit("close", 1006);
  expect(onClose).toHaveBeenLastCalledWith(1006);
});

test("closes the socket when listener registration fails", () => {
  class FailingSocket extends Socket {
    on() {
      throw new Error("listener setup failed");
    }
  }
  expect(() =>
    createWebSocketSession({ url: "wss://mail.test/ws", WebSocketImpl: FailingSocket }),
  ).toThrow("listener setup failed");
  expect(Socket.current.closed.code).toBe(1000);
});
