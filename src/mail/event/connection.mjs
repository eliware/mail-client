import createWebSocketSession from "../websocket/session.mjs";
import socketUrl from "../websocket/address.mjs";
import validateEventOptions from "../websocket/options.mjs";
import createEventConnectionLogger from "./connection/logging.mjs";
import createEventProcessor from "./processor.mjs";
import createReadyState from "../ready-state.mjs";
import createEventConnectionState from "./connection/state.mjs";
import createReconnectScheduler from "./reconnect-scheduler.mjs";
import createTokenRequest from "./token-request.mjs";
export default function createEventConnection({
  baseUrl,
  getAccessToken,
  acknowledgeEvent,
  WebSocketImpl = globalThis.WebSocket,
  after,
  consumerId,
  onEvent,
  onError = () => {},
  onState = () => {},
  autoReconnect = true,
  retryDelayMs = 500,
  maxReconnectDelayMs = 30_000,
  logger,
} = {}) {
  const logs = createEventConnectionLogger(logger);
  validateEventOptions({
    getAccessToken,
    WebSocketImpl,
    onEvent,
    onError,
    onState,
    consumerId,
    acknowledgeEvent,
    logger,
    retryDelayMs,
    maxReconnectDelayMs,
    after,
  });
  let cursor = after ?? null,
    socket;
  let stopped = false,
    authenticated = false;
  let processing = Promise.resolve();
  const { ready, settle: settleReady } = createReadyState();
  const lifecycle = createEventConnectionState({ onState, onError, settleReady });
  const tokenRequest = createTokenRequest(getAccessToken);
  const processEvent = createEventProcessor({
    getCursor: () => cursor,
    setCursor: (value) => {
      cursor = value;
    },
    consumerId,
    acknowledgeEvent,
    onEvent,
    logs,
  });
  async function connect() {
    if (stopped) return;
    lifecycle.transition("connecting");
    authenticated = false;
    logs.started(cursor);
    let token;
    try {
      token = await tokenRequest.read();
    } catch (error) {
      if (stopped) return;
      logs.tokenProviderFailed(error);
      if (!reconnect.schedule(1006, error)) lifecycle.fail(error);
      else lifecycle.report(error);
      return;
    }
    if (stopped) return;
    if (typeof token !== "string" || token.length === 0) {
      const error = new TypeError("getAccessToken must return a non-empty bearer token");
      stopped = true;
      logs.invalidToken();
      lifecycle.fail(error);
      return;
    }
    try {
      socket = createWebSocketSession({
        url: socketUrl(baseUrl, consumerId === undefined ? cursor : null, consumerId),
        token,
        WebSocketImpl,
        onAuthenticated: () => {
          authenticated = lifecycle.state !== "closed" && lifecycle.state !== "failed";
          reconnect.reset();
          lifecycle.transition("authenticated");
          if (authenticated) logs.authenticated(cursor);
          settleReady();
        },
        onEvent: (event) => {
          processing = processing
            .then(() => (stopped ? undefined : processEvent(event)))
            .catch((error) => {
              logs.eventFailed(event, error);
              reconnect.cancel();
              lifecycle.fail(error);
              stopped = true;
              socket.close(4011, "event processing failed");
            });
        },
        onClose: (code) => {
          logs.closed(code, authenticated, cursor);
          const reconnecting = reconnect.schedule(code);
          if (reconnecting) return;
          lifecycle.transition(code === 1000 ? "closed" : "failed", { closeCode: code });
          settleReady(new Error(`WebSocket authentication closed with code ${code}`));
        },
        onError: (error) => {
          logs.socketFailed(error);
          lifecycle.report(error);
        },
      });
    } catch (error) {
      stopped = true;
      logs.startFailed(error);
      lifecycle.fail(error);
    }
  }
  const reconnect = createReconnectScheduler({
    enabled: autoReconnect,
    retryDelayMs,
    maxReconnectDelayMs,
    isStopped: () => stopped,
    connect,
    lifecycle,
    logs,
    getCursor: () => cursor,
  });
  void connect();
  return {
    ready,
    get state() {
      return lifecycle.state;
    },
    get cursor() {
      return cursor;
    },
    close() {
      stopped = true;
      tokenRequest.cancel();
      reconnect.cancel();
      lifecycle.transition("closed");
      logs.clientClosed(cursor);
      settleReady(new Error("WebSocket connection closed by the client"));
      socket?.close(1000, "client closed");
    },
  };
}
