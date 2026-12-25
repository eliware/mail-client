import { expect, jest, test } from "@jest/globals";
import createMessageHandler from "../../../../src/mail/websocket/session/message.mjs";

function start(callbacks = {}) {
  const socket = { close: jest.fn() };
  const handlers = {
    onAuthenticated: jest.fn(),
    onEvent: jest.fn(),
    onError: jest.fn(),
    ...callbacks,
  };
  const handleMessage = createMessageHandler({ socket, ...handlers });
  return { socket, handleMessage, ...handlers };
}

test("authenticates once before emitting JSON text events", () => {
  const session = start();
  session.handleMessage(Buffer.from('{"type":"authenticated"}'), false);
  session.handleMessage(Buffer.from('{"type":"authenticated"}'), false);
  session.handleMessage(Buffer.from('{"event_id":"1"}'), false);

  expect(session.onAuthenticated).toHaveBeenCalledTimes(1);
  expect(session.onEvent).toHaveBeenCalledWith({ event_id: "1" });
  expect(session.onEvent).toHaveBeenCalledTimes(1);
  expect(session.onError).not.toHaveBeenCalled();
});

test("closes binary and invalid JSON frames", () => {
  const binary = start();
  binary.handleMessage(Buffer.from("{}"), true);
  expect(binary.socket.close).toHaveBeenCalledWith(4002, "JSON text required");
  expect(binary.onError.mock.calls[0][0]).toBeInstanceOf(TypeError);

  const invalidJson = start();
  invalidJson.handleMessage({ data: "{" });
  expect(invalidJson.socket.close).toHaveBeenCalledWith(4002, "invalid JSON frame");
  expect(invalidJson.onError.mock.calls[0][0]).toBeInstanceOf(SyntaxError);

  if (typeof Blob !== "undefined") {
    const binaryBlob = start();
    binaryBlob.handleMessage({ data: new Blob(["{}"]), type: "binary" });
    expect(binaryBlob.socket.close).toHaveBeenCalledWith(4002, "JSON text required");
  }
  for (const data of [new ArrayBuffer(2), new Uint8Array([123])]) {
    const binaryView = start();
    binaryView.handleMessage({ data });
    expect(binaryView.socket.close).toHaveBeenCalledWith(4002, "JSON text required");
  }
});

test("requires authentication before accepting events", () => {
  const session = start();
  session.handleMessage({ data: "{}" });

  expect(session.onError.mock.calls[0][0]).toEqual(
    new Error("mail-server did not acknowledge WebSocket authentication"),
  );
  expect(session.socket.close).toHaveBeenCalledWith(4008, "authentication required");
  expect(session.onEvent).not.toHaveBeenCalled();
});
