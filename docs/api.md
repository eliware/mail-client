# API reference

The package root provides `createMailClient` and `MailApiError` through its default export. The TypeScript declarations describe these properties.

## Create a client

Call `createMailClient(options)` to create an HTTP and WebSocket client.

| Option           | Required | Default                                         | Description                                    |
| ---------------- | -------- | ----------------------------------------------- | ---------------------------------------------- |
| `baseUrl`        | Yes      | None                                            | HTTP or HTTPS base address for mail-server.    |
| `getAccessToken` | Yes      | None                                            | Returns a bearer token as a string or promise. |
| `fetchImpl`      | No       | `globalThis.fetch`                              | Supplies the Fetch function for HTTP requests. |
| `WebSocketImpl`  | No       | `globalThis.WebSocket`                          | Supplies the WebSocket constructor.            |
| `timeoutMs`      | No       | `15000`                                         | Sets the timeout for each HTTP request.        |
| `logger`         | No       | Node.js: `@eliware/common/log`, browser: silent | Supplies `debug`, `warn`, and `error` methods. |

Use an HTTP or HTTPS base address without a path, query, fragment, user name, or password. The client resolves request paths on that address. A leading `//` becomes one root slash. Absolute URLs must use the configured address.

The token provider runs before each HTTP request and each new WebSocket connection. It must return a non-empty string. For WebSocket connections, the client passes an `AbortSignal` to the provider and aborts it when the connection closes. The client does not inspect token claims or refresh tokens by itself.

The client combines the request timeout with a caller-provided `AbortSignal`. It passes the combined signal to the token provider and Fetch. This stops token retrieval when the request times out or the caller aborts. The client does not retry failed requests.

## HTTP request methods

### `request(path, options)`

Send an authenticated HTTP request and receive its native `Response`.

```js
const response = await mail.request("/api/status");
const envelope = await response.json();
```

The client sets `Accept: application/json` and `Authorization: Bearer <token>`. It uppercases the HTTP method. It serializes plain object bodies as JSON and sets the JSON content type when needed. It passes these body types through unchanged: strings, `FormData`, `Blob`, `URLSearchParams`, and byte arrays.

The client throws `MailApiError` for every non-2xx response. Use the native response from a 2xx call for binary data, streaming, and headers.

### `requestJson(path, options)`

Send an authenticated HTTP request and return the parsed JSON body. The method does not unwrap the server envelope.

```js
const envelope = await mail.requestJson("/api/status");
console.log(envelope.data, envelope.request_id);
```

Use `request()` when a route returns a body that is not JSON. Use `requestJson()` only when the route returns JSON.

## JSON response shape

A 2xx JSON route returns the mail-server envelope:

```json
{
  "data": {},
  "request_id": "request-id"
}
```

The client keeps the envelope unchanged. Common data fields include `messages` for message lists, `results` for query results, and `readiness.ready` for status. Read the route response for its complete data shape.

## API methods

All methods in this table return the complete JSON envelope, except `attachments.download()`, which returns a native `Response`.

| Method                                    | Route                                  | Notes                                                        |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------------------------ |
| `auth.requestBrowserToken()`              | `POST /api/auth/token`                 | Requests a short-lived browser token.                        |
| `status()`                                | `GET /api/status`                      | Returns API and dependency state.                            |
| `inbox.list(filters)`                     | `GET /api/inbox`                       | Lists inbound messages.                                      |
| `messages.list(filters)`                  | `GET /api/messages`                    | Lists messages.                                              |
| `messages.unreadCount()`                  | `GET /api/messages/unread-count`       | Returns the unread count.                                    |
| `messages.get(id)`                        | `GET /api/messages/{id}`               | Reads a message and attachment metadata.                     |
| `messages.headers(id)`                    | `GET /api/messages/{id}/headers`       | Reads message headers.                                       |
| `messages.thread(id)`                     | `GET /api/messages/{id}/thread`        | Reads the message conversation.                              |
| `messages.update(id, changes)`            | `PATCH /api/messages/{id}`             | Changes only the supplied message fields.                    |
| `messages.delete(id)`                     | `DELETE /api/messages/{id}`            | Deletes a message.                                           |
| `messages.saveDiscordLink(id, link)`      | `PUT /api/messages/{id}/discord-links` | Saves an inbound message link.                               |
| `search(query)`                           | `GET /api/search?q={query}`            | Finds matching inbound and sent messages.                    |
| `sent.list(filters)`                      | `GET /api/sent`                        | Lists sent messages.                                         |
| `sent.get(id)`                            | `GET /api/sent/{id}`                   | Reads a sent message, attachments, deliveries, and attempts. |
| `sent.status(id)`                         | `GET /api/sent/{id}/status`            | Reads status, deliveries, and attempts.                      |
| `sent.retry(id)`                          | `POST /api/sent/{id}/retry`            | Retries eligible sends.                                      |
| `sent.cancel(id)`                         | `POST /api/sent/{id}/cancel`           | Cancels eligible sends.                                      |
| `sent.retryUncertain(id, options)`        | `POST /api/sent/{id}/retry-uncertain`  | Requires duplicate-risk confirmation.                        |
| `sent.delete(id)`                         | `DELETE /api/sent/{id}`                | Deletes a sent message record.                               |
| `sent.saveDiscordLink(id, link)`          | `PUT /api/sent/{id}/discord-links`     | Saves a sent message link.                                   |
| `discordLinks.find(channelId, messageId)` | `GET /api/discord-links`               | Finds a mail record by its Discord link.                     |
| `domains.list()`                          | `GET /api/domains`                     | Lists managed domains.                                       |
| `domains.create(domain)`                  | `POST /api/domains`                    | Adds a managed domain.                                       |
| `domains.delete(domain)`                  | `DELETE /api/domains/{domain}`         | Removes a managed domain.                                    |
| `send(message)`                           | `POST /api/send`                       | Queues ordinary JSON mail.                                   |
| `sendMultipart(formData)`                 | `POST /api/send-multipart`             | Queues ordinary multipart mail.                              |
| `attachments.download(id)`                | `GET /api/attachments/{id}`            | Returns attachment bytes and response headers.               |
| `events.read(options)`                    | `GET /api/events`                      | Reads event records after an optional cursor.                |
| `events.acknowledge(consumerId, cursor)`  | `POST /api/events/ack`                 | Saves a durable consumer cursor.                             |

Pass a non-empty ID to methods that read or change one item. The client converts path IDs to strings and URL-encodes them.

Pass `discordChannelId` and `discordMessageId` as decimal Discord Snowflake strings to each `saveDiscordLink()` method. The client rejects zero, non-decimal, and out-of-range IDs before it sends a request. A save method returns `data.message_id` or `data.outbound_id`, plus the Discord links in `data.discord_links`. The `discordLinks.find()` method returns `data.mail_kind` and `data.mail_id`. These methods preserve standard `MailApiError` failures.

## List filters

For guarded sends, see [Guarded replies](#guarded-replies). Both send methods use the versioned reply route when you supply `once` or `confirmationToken`.

Pass filter objects to `inbox.list()`, `messages.list()`, `sent.list()`, and `events.read()`. The client omits `null` and `undefined` values. It encodes array values as repeated query parameters.

Inbound routes accept filters such as `limit`, `before`, `after`, `query`, `folder`, `domain`, `address`, `from`, and `to`. Sent routes accept `limit`, `before`, `after`, `query`, `from`, and `to`. mail-server validates, caps, or ignores filters according to its API contract.

`events.read()` returns `data.events`, `data.next_cursor`, and `data.has_more`. It maps `consumerId` to the `consumer_id` query parameter. It rejects calls that include both `after` and `consumerId`.

Set `teamMailV1: true` in `events.read()` or `connectEvents()` to receive `reply.updated` events.
The client keeps this option across reconnects.
The `ReplyUpdatedEvent` type describes the event. Its payload includes `message_id` and `revision`.
Keep `event_id` and `message_id` as decimal strings.

Both modes receive `message.deleted` for inbound mail and `outbound.deleted` for sent mail without this option.
Use `payload.message_id` or `payload.outbound_id` to remove the copy from open views.
When you resolve a task, the server keeps the message.

After you process an HTTP page, call `events.acknowledge()` to save progress for a durable consumer.
The event acknowledgement method maps `consumerId` to `consumer_id` in its JSON body. Pass a stable consumer ID and a decimal cursor string.

## Send data

Pass a JSON object to `send()`. Common fields include `from`, `to`, `cc`, `bcc`, `subject`, `body`, `html`, `attachments`, `idempotencyKey`, `replyToMessageId`, `replyMode`, and `forwardMessageId`.

Use `replyMode` values `reply`, `reply-all`, or `forward` with the matching source-message field. mail-server decides which send actions the caller may use and which sender addresses it accepts.

The library does not retry any request. Include a stable idempotency key when the application retries a send after an uncertain network result. `sent.retryUncertain()` also requires `{ deliveryId, confirmDuplicateRisk: true }`.

For file uploads, create a native `FormData` object and call `sendMultipart(formData)`. Append fields accepted by the mail-server multipart route. Do not set the multipart content type manually.

## Attachments

Call `attachments.download(id)` to receive a `Response`. Use `response.body` to process large files as a stream. Use `response.arrayBuffer()` for a complete in-memory byte buffer. Read the response headers for metadata supplied by mail-server.

## Errors

`MailApiError` extends `Error`. It reports HTTP failures, missing team support and uncertain replies. It exposes these properties:

| Property    | Description                                                  |
| ----------- | ------------------------------------------------------------ |
| `status`    | HTTP status or a local status for team requests.             |
| `code`      | API error code or `MAIL_API_ERROR` when no code exists.      |
| `requestId` | Request ID from the error envelope or `x-request-id` header. |
| `payload`   | JSON, response text, a local error object or `null`.         |

The client keeps the server error code and message when available.
If the status response lacks `teamMailV1: true`, the client reports `unsupported_action` with local status `501`.
The client stops before the team action.

After the server confirms team support, a guarded reply can fail without a usable response.
The client reports `reply_uncertain` with local status `0` and keeps the request ID when available.
This status does not prove that the server received the reply.

The status check and ordinary requests preserve network and token provider errors.
Timeouts and cancellations on those requests use platform errors.

## WebSocket event methods

### `connectEvents(options)`

Open the `/ws` route and receive event notifications. The WebSocket URL uses `ws` for an HTTP base address and `wss` for an HTTPS base address. The client puts the optional `after` cursor or `consumer_id` in the URL and excludes tokens.

After the socket opens, the client sends this JSON frame as its first message:

```json
{ "type": "authenticate", "token": "<bearer-token>" }
```

The client waits for this server frame before it delivers events:

```json
{ "type": "authenticated" }
```

The server must send authentication and event messages as JSON text frames. The client rejects binary frames. Node.js sockets can pass text frames as byte buffers. The client accepts those buffers when the socket identifies the frame as text.

The client closes the socket with code `4002` for invalid frames.
The client uses code `4008` when the first server message does not acknowledge authentication.
The client uses code `4011` when an event handler or acknowledgement fails.
The client stops automatic reconnects when the peer returns any of these codes.

| Option                | Default       | Description                                                                    |
| --------------------- | ------------- | ------------------------------------------------------------------------------ |
| `teamMailV1`          | `false`       | Requests optional `reply.updated` notifications.                               |
| `onEvent(event)`      | Required      | Processes one JSON event. A returned promise delays cursor acknowledgement.    |
| `onError(error)`      | No operation  | Receives socket, handler, and acknowledgement errors.                          |
| `onState(change)`     | No operation  | Receives connection lifecycle state changes.                                   |
| `logger`              | Client logger | Overrides the logger for this event connection.                                |
| `after`               | Live edge     | Starts event replay after a decimal cursor.                                    |
| `consumerId`          | None          | Sends `consumer_id` to the server and enables durable cursor acknowledgements. |
| `autoReconnect`       | `true`        | Reconnects after unexpected closure.                                           |
| `retryDelayMs`        | `500`         | Sets the first reconnect wait interval.                                        |
| `maxReconnectDelayMs` | `30000`       | Sets the longest reconnect wait interval.                                      |
| `WebSocketImpl`       | Client option | Overrides the WebSocket constructor for this connection.                       |

The connection object exposes `state`, `ready`, `cursor`, and `close()`. Its state is `connecting`, `authenticated`, `reconnecting`, `closed`, or `failed`. The optional `onState` callback receives state changes, the prior state, and retry details when available. Callback errors do not stop the connection. Calling `close()` sets `state` to `closed`. Later socket callbacks do not change that state.

The `ready` promise resolves after the first authentication acknowledgement. When `autoReconnect` is enabled, retryable token-provider failures and socket closures keep `ready` pending while the client retries. After the first authentication, use `state` or `onState` to observe later disconnects and recovery. The promise rejects when retries stop before authentication, the token value is invalid, socket construction or listener registration fails, or the caller closes the connection.

The server accepts cursors from `0` through the maximum Snowflake ID. It requires decimal strings without leading zeroes, except for `0` itself.

The client calls one event handler at a time. With `consumerId`, it sends that ID in the WebSocket URL and acknowledges each event after its handler succeeds. The server stores progress for that consumer. The client advances `cursor` only after the server accepts the acknowledgement. If event handling or acknowledgement fails, the client reports the error, closes the socket, and stops automatic reconnects.

Do not pass both `after` and `consumerId`. The server uses `after` for cursor-based replay and `consumer_id` for durable replay. The server rejects a request that includes both values.

Without `consumerId`, `cursor` remains in memory and is used when the connection reconnects. Store the cursor outside the client if it must survive a new process start. Make event handlers safe to run more than once.

The event has `event_id`, `cursor`, `event_type`, `occurred_at`, and `payload` fields. Event payloads signal that data changed. Read complete message data through HTTP methods.

## Runtime logging

The Node.js entry uses timestamped JSON logs through `@eliware/common/log` by default. Set `MAIL_CLIENT_LOG_LEVEL` or `LOG_LEVEL` to `debug` to enable debug records. The browser entry has no Node-only logging import and uses a silent logger by default. Supply an object with `debug`, `warn`, and `error` methods to inject a logger.

The client logs HTTP methods, response statuses, durations, error names, request IDs, and WebSocket lifecycle details. It does not log bearer tokens, message bodies, attachment bytes, event payloads, or full request addresses. Pass `logger` in event connection options to override the client logger for a WebSocket connection.

## Guarded replies

Call `reply(id, fields)` for JSON or `replyMultipart(id, formData)` for files.
Use a decimal string for the message ID.
Both methods check `data.capabilities.teamMailV1` at `GET /api/status` before they post to `/api/v1/messages/{id}/reply`.
The client does not retry through a legacy route.

Include `text`, `replyMode`, a stable `idempotencyKey`, and a boolean `once`.
For multipart requests, use the strings `"true"` and `"false"` for `once`.
If the preview requires confirmation, confirm the destination before you include `confirmationToken`.
If you include `replyToMessageId`, match the route ID.
For a deliberate follow-up, use a new key with `once` set to false.

An HTTP 202 response includes `data.outboundId`.
If the client reports `reply_uncertain`, check the reply status before you retry.
For a retry, use the same key and content with new attachment files.

## Team mail

Use decimal strings for mail IDs. The client checks `data.capabilities.teamMailV1` before team message actions and open queue requests.
For the open queue, use a [role credential](usage.md#work-with-a-role-queue) from a trusted application.
An operator token does not select a role queue.
If the server lacks support, the client reports `unsupported_action`.
Existing reads, lists without the open queue filter, and deletions work without the flag.

- Use `messages.verifyMessage(id)` to read `data.verification`.
- Use `messages.inspectMessage(id, options)` to read `data.inspect`.
- Use `messages.getReplyStatus(id)` to check `data.alreadyReplied`.
- Use `messages.getWebhookStatus(id)` to check webhook attempts.
- Use `messages.previewReply(id, { from, text })` to check the destination before you send a reply.
- Use `messages.resolveMessage(id)` to remove a task from the open queue for your role.
- Pass `{ queue: "open" }` to `inbox.list()` or `messages.list()` to request open tasks.

For more entries, pass the matching value from `data.inspect.cursors` as `attachmentsCursor`, `repliesCursor`, `webhooksCursor`, or `historyCursor`.
Keep the same role and message ID for each page. A null request count means that the count is unknown. An unknown status does not prove success.

If you pass `once` or `confirmationToken` to `send()` or `sendMultipart()`, include `replyToMessageId`, `once`, and `idempotencyKey`.
The client applies the same guards as `reply()` and `replyMultipart()`.
Only include the token after you confirm the preview destination.
