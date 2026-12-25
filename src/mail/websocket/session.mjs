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
  let listenerSetupFailed = false;
  try {
    subscribe(socket, "open", () => {
      socket.send(JSON.stringify({ type: "authenticate", token }));
    });
    subscribe(
      socket,
      "message",
      createMessageHandler({ socket, onAuthenticated, onEvent, onError }),
    );
    subscribe(socket, "close", (event) => {
      if (!listenerSetupFailed) onClose(typeof event === "number" ? event : (event?.code ?? 1006));
    });
    subscribe(socket, "error", (error) =>
      onError(error instanceof Error ? error : new Error("WebSocket error")),
    );
  } catch (error) {
    listenerSetupFailed = true;
    socket.close(1000, "listener setup failed");
    throw error;
  }
  return socket;
}

export default createWebSocketSession;
