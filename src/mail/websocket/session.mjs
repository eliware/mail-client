import subscribe from "./listeners.mjs";
import createMessageHandler from "./session/message.mjs";

function createWebSocketSession({
  url,
  token,
  WebSocketImpl,
  onAuthenticated,
  onEvent,
  onClose,
  onError,
}) {
  const socket = new WebSocketImpl(url);
  let closed = false;
  function listen(name, handler) {
    subscribe(socket, name, (...args) => {
      if (!closed) handler(...args);
    });
  }
  try {
    listen("open", () => {
      socket.send(JSON.stringify({ type: "authenticate", token }));
    });
    listen("message", createMessageHandler({ socket, onAuthenticated, onEvent, onError }));
    listen("close", (event) => {
      closed = true;
      onClose(typeof event === "number" ? event : (event?.code ?? 1006));
    });
    listen("error", (error) =>
      onError(error instanceof Error ? error : new Error("WebSocket error")),
    );
  } catch (error) {
    closed = true;
    socket.close(1000, "listener setup failed");
    throw error;
  }
  return socket;
}

export default createWebSocketSession;
