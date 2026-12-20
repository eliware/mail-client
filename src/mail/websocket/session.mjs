import eventData from "./frames.mjs";
import subscribe from "./listeners.mjs";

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
  let authenticated = false;
  try {
    subscribe(socket, "open", () => {
      socket.send(JSON.stringify({ type: "authenticate", token }));
    });
    subscribe(socket, "message", (value, isBinary) => {
      const data = value?.data;
      if (
        isBinary ||
        (typeof Blob !== "undefined" && data instanceof Blob) ||
        data instanceof ArrayBuffer ||
        ArrayBuffer.isView(data) ||
        (isBinary !== false && (value instanceof ArrayBuffer || ArrayBuffer.isView(value)))
      ) {
        onError(new TypeError("WebSocket frames must use JSON text"));
        socket.close(4002, "JSON text required");
        return;
      }
      let message;
      try {
        message = JSON.parse(eventData(value));
      } catch (error) {
        onError(error);
        socket.close(4002, "invalid JSON frame");
        return;
      }
      if (!authenticated) {
        if (message?.type === "authenticated") {
          authenticated = true;
          onAuthenticated();
          return;
        }
        onError(new Error("mail-server did not acknowledge WebSocket authentication"));
        socket.close(4008, "authentication required");
        return;
      }
      if (message?.type !== "authenticated") onEvent(message);
    });
    subscribe(socket, "close", (event) =>
      onClose(typeof event === "number" ? event : (event?.code ?? 1006)),
    );
    subscribe(socket, "error", (error) =>
      onError(error instanceof Error ? error : new Error("WebSocket error")),
    );
  } catch (error) {
    socket.close(1000, "listener setup failed");
    throw error;
  }
  return socket;
}

export default createWebSocketSession;
