import isBinaryFrame from "../frame-policy.mjs";
import eventData from "../frames.mjs";

function createMessageHandler({ socket, onAuthenticated, onEvent, onError }) {
  let authenticated = false;
  return (value, isBinary) => {
    if (isBinaryFrame(value, isBinary)) {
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
  };
}

export default createMessageHandler;
