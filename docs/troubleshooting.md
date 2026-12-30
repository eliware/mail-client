# Troubleshooting

Use this guide to find common mail-server API and WebSocket connection problems.

## HTTP authentication fails

Check that the token provider returns a valid bearer token for every request. mail-client calls the provider before each HTTP request.

For browser requests, request a new short-lived token through the signed-in host application. Keep long-lived API tokens on the server.

Read the `MailApiError` status, code, and request ID. Use the request ID to find the matching mail-server log record.

## Browser requests fail

Check that mail-server allows the exact browser site address. Include the scheme and port from the browser address.

Allow the browser site address for both HTTP and WebSocket access. Check the browser network panel for CORS details.

## WebSocket events are missing

Wait for `connection.ready` before treating the first connection as authenticated. Read `connection.state` or use `onState` to monitor later reconnects. The server must send `{"type":"authenticated"}` before it sends events.

Check that the token provider returns a valid token when mail-client opens or reconnects a socket. Refresh browser tokens before they expire.

Check the `onError` callback for socket, event handler, or acknowledgement failures. Event handlers must succeed before mail-client acknowledges their cursor.

## Debug logs are missing

Set `MAIL_CLIENT_LOG_LEVEL=debug` or `LOG_LEVEL=debug` before the Node.js process starts. The Node.js entry uses `@eliware/common/log` to write timestamped JSON records.

The browser entry stays silent by default. Pass a logger with `debug`, `warn`, and `error` methods to receive browser-side records.

mail-client omits tokens, message bodies, attachment bytes, event payloads, and complete request addresses from its own records.

## A role request fails

If you receive `unsupported_action`, pause the role client.
Check `data.capabilities.teamMailV1` on every server instance before you continue work.
Do not retry a guarded reply through an older route.

For HTTP 403, check the [credential type](usage.md#credentials) and the permissions for the action.
Role credentials cannot use `mail.search()`, read raw headers, open threads or delete mail.
For HTTP 404, check that the role can see the message.
Do not use an operator credential to bypass a role restriction.

## A guarded reply fails

- For `preview_changed`, request a new preview before you confirm the destination.
- For `already_replied`, check `messages.getReplyStatus(id)` before you plan a new reply.
- For `key_conflict`, compare the request with the content you first sent under that key.
- For `reply_uncertain`, follow the [retry guidance](api.md#guarded-replies).
