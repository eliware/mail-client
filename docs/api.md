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

| Method                                    | Route                                   | Notes                                                        |
| ----------------------------------------- | --------------------------------------- | ------------------------------------------------------------ |
| `auth.requestBrowserToken()`              | `POST /api/auth/token`                  | Requests a short-lived browser token.                        |
| `status()`                                | `GET /api/status`                       | Returns API and dependency state.                            |
| `inbox.list(filters)`                     | `GET /api/inbox`                        | Lists inbound messages.                                      |
| `messages.list(filters)`                  | `GET /api/messages`                     | Lists messages.                                              |
| `messages.unreadCount()`                  | `GET /api/messages/unread-count`        | Returns the unread count.                                    |
| `messages.get(id, options)`               | `GET /api/messages/{id}`                | Reads a message and attachment metadata.                     |
| `messages.inspectMessage(id)`             | `GET /api/messages/{id}/inspect`        | Reads the message, attachments and recent replies.           |
| `messages.getReplies(id, options)`        | `GET /api/messages/{id}/replies`        | Reads reply history.                                         |
| `messages.getWebhookStatus(id)`           | `GET /api/messages/{id}/webhook-status` | Reads webhook results for an operator.                       |
| `messages.previewReply(id, body)`         | `POST /api/messages/{id}/preview`       | Checks recipients without sending mail.                      |
| `messages.headers(id)`                    | `GET /api/messages/{id}/headers`        | Reads message headers.                                       |
| `messages.thread(id)`                     | `GET /api/messages/{id}/thread`         | Reads the message conversation.                              |
| `messages.update(id, changes)`            | `PATCH /api/messages/{id}`              | Changes only the supplied message fields.                    |
| `messages.delete(id)`                     | `DELETE /api/messages/{id}`             | Deletes a message.                                           |
| `messages.saveDiscordLink(id, link)`      | `PUT /api/messages/{id}/discord-links`  | Saves an inbound message link.                               |
| `search(query)`                           | `GET /api/search?q={query}`             | Finds matching inbound and sent messages.                    |
| `sent.list(filters)`                      | `GET /api/sent`                         | Lists sent messages.                                         |
| `sent.get(id, options)`                   | `GET /api/sent/{id}`                    | Reads a sent message, attachments, deliveries, and attempts. |
| `sent.status(id)`                         | `GET /api/sent/{id}/status`             | Reads status, deliveries, and attempts.                      |
| `sent.retry(id)`                          | `POST /api/sent/{id}/retry`             | Retries eligible sends.                                      |
| `sent.cancel(id)`                         | `POST /api/sent/{id}/cancel`            | Cancels eligible sends.                                      |
| `sent.retryUncertain(id, options)`        | `POST /api/sent/{id}/retry-uncertain`   | Requires duplicate-risk confirmation.                        |
| `sent.delete(id)`                         | `DELETE /api/sent/{id}`                 | Deletes a sent message record.                               |
| `sent.saveDiscordLink(id, link)`          | `PUT /api/sent/{id}/discord-links`      | Saves a sent message link.                                   |
| `discordLinks.find(channelId, messageId)` | `GET /api/discord-links`                | Finds a mail record by its Discord link.                     |
| `domains.list()`                          | `GET /api/domains`                      | Lists managed domains.                                       |
| `domains.create(domain)`                  | `POST /api/domains`                     | Adds a managed domain.                                       |
| `domains.delete(domain)`                  | `DELETE /api/domains/{domain}`          | Removes a managed domain.                                    |
| `send(message)`                           | `POST /api/send`                        | Queues a JSON send request.                                  |
| `sendMultipart(formData)`                 | `POST /api/send-multipart`              | Queues a multipart send request.                             |
| `attachments.download(id)`                | `GET /api/attachments/{id}`             | Returns attachment bytes and response headers.               |
| `events.read(options)`                    | `GET /api/events`                       | Reads event records after an optional cursor.                |
| `events.acknowledge(consumerId, cursor)`  | `POST /api/events/ack`                  | Saves a durable consumer cursor.                             |

Pass a non-empty ID to methods that read or change one item. The client encodes path IDs for URLs. For inspection, previews, reply history, webhook status and retained reads, pass decimal strings.

Pass `discordChannelId` and `discordMessageId` as decimal Discord Snowflake strings to each `saveDiscordLink()` method. The client rejects zero, non-decimal, and out-of-range IDs before it sends a request. A save method returns `data.message_id` or `data.outbound_id`, plus the Discord links in `data.discord_links`. The `discordLinks.find()` method returns `data.mail_kind` and `data.mail_id`. These methods preserve standard `MailApiError` failures.

## Mailbox inspection

Use decimal strings for cursor IDs. The mailbox methods reject numeric cursor IDs before transport.

- Call `messages.inspectMessage(id)` to read `data.message`, `data.attachments` and `data.replies`.
- Call `messages.getReplies(id, { before, beforeId })` to read older replies.
- With operator access, call `messages.getWebhookStatus(id)` to read `data.webhooks`.
- Call `messages.previewReply(id, body)` to check recipients and warnings without sending mail.
- For a recipient preview, omit the body. For files, supply only metadata.

The client preserves `origin`, author, envelope sender, reply address, DMARC result, flags and recipients. An unknown source does not prove that the mail came from a local client.
A server that lacks a route can return a `MailApiError`. The client does not send mail during a preview.

## Compatibility with 27.0.1

Version 27.0.10 starts from 27.0.0 and keeps the public methods and types from 27.0.1.
The client calls the inspection, preview and webhook routes directly. A preview does not send mail or authorize a guarded reply.
The current server contract does not provide the team operations.
The client rejects these calls with `MailApiError`, status `501` and code `unsupported_action` before any HTTP request.

- The `reply(id, fields)` and `replyMultipart(id, formData)` methods require guards.
- The `send()` and `sendMultipart()` methods reject `once` or `confirmationToken`. This includes `once: false` and empty tokens.
- The `messages.verifyMessage()`, `messages.resolveMessage()` and `messages.getReplyStatus()` methods require team data.
- The inbox and message lists reject `queue: "open"`. Inspection rejects `attachmentsCursor`, `repliesCursor`, `webhooksCursor` and `historyCursor`.

If the client rejects a guard, stop the operation. Do not remove the guard to retry.
The client rejects these guards before it requests a token. The server receives no submission.

For inspection, read `data.message`, `data.attachments` and `data.replies`. The client preserves `data.inspect` when the server supplies it.
If the response lacks that field, access to `data.inspect` raises `unsupported_action`. The client does not infer team history.
Webhook results preserve `state` and `requestCount`. When missing, those properties expose `status` and `attempts` without changing the JSON output.

The event methods preserve `teamMailV1: true` as a query option across reconnects. This option does not grant access or enable team actions.
The client passes event payloads through without adding missing revisions.

## List filters

For message and sent lists, use an inclusive UTC `since` value. For all inbound folders, set `folder: "all"`.
For older rows, pass the exact last timestamp as `before` and its ID as `beforeId`.
For newer rows, pair `after` with `afterId`. Keep the same filters and timestamp precision.

For operator reads, pass `{ includeDeleted: true }` to `messages.list`, `messages.get`, `sent.list` or `sent.get`.
The server rejects browser sessions for retained reads. If the server omits confirmation, the client reports `RETAINED_READ_UNSUPPORTED`.

Pass filter objects to `inbox.list()`, `messages.list()`, `sent.list()`, and `events.read()`. The client omits `null` and `undefined` values. It encodes array values as repeated query parameters.

Inbound routes accept filters such as `limit`, `before`, `after`, `query`, `folder`, `domain`, `address`, `from`, and `to`. Sent routes accept `limit`, `before`, `after`, `query`, `from`, and `to`. mail-server validates, caps, or ignores filters according to its API contract.

`events.read()` returns `data.events`, `data.next_cursor`, and `data.has_more`. It maps `consumerId` to the `consumer_id` query parameter. It rejects calls that include both `after` and `consumerId`.

The event acknowledgement method maps `consumerId` to `consumer_id` in its JSON body. Pass a stable consumer ID and a decimal cursor string.

## Send data

Pass a JSON object to `send()`. Common fields include `from`, `to`, `cc`, `bcc`, `subject`, `text`, `body`, `html`, `attachments`, `idempotencyKey`, `replyToMessageId`, `replyMode`, and `forwardMessageId`.

Use `replyMode` values `reply`, `reply-all`, or `forward` with the matching source-message field. mail-server decides which send actions the caller may use and which sender addresses it accepts.

The library does not retry HTTP requests. After a timeout, the result can remain unknown.
An idempotency key identifies one submission so that the server can recognize a repeated request.

- Before the first ordinary send, set `idempotencyKey` to a unique string.
- If the first request had no key, check the server result before you send again.
- If you retry a keyed request, use the same key, recipients, text, files and reply references.
- If the server returns HTTP 409 for a changed request, stop the retry.
- For a deliberate new message, use a new key.

The client copies JSON and multipart data before token retrieval. Later edits do not change the pending request.

The `sent.retryUncertain(id, options)` method asks the server to send an existing message again. The recipient might receive a duplicate.
Use this method only after you accept that risk. Supply a nonempty `deliveryId` string and `confirmDuplicateRisk: true`.
Do not use this method to retry a rejected guard.

For file uploads, create a native `FormData` object and call `sendMultipart(formData)`. Append fields accepted by the mail-server multipart route. Do not set the multipart content type manually.

## Attachments

Call `attachments.download(id)` to receive a `Response`. Use `response.body` to process large files as a stream. Use `response.arrayBuffer()` for a complete in-memory byte buffer. Read the response headers for metadata supplied by mail-server.

## Errors

`MailApiError` extends `Error`. The client uses it for HTTP errors and unsupported operations.
When the client rejects a guard locally, it supplies the status and error details without an HTTP response.

The error exposes these properties.

| Property    | Description                                                         |
| ----------- | ------------------------------------------------------------------- |
| `status`    | HTTP status or 501 for an unsupported operation.                    |
| `code`      | API error code or `MAIL_API_ERROR` when no code exists.             |
| `requestId` | Request ID from the envelope or header, or `null` when unavailable. |
| `payload`   | Local error details, response JSON, text or `null`.                 |

For HTTP errors, the client reads `request_id` from the envelope or `x-request-id` from the headers.
If a 2xx response contains invalid JSON, the client adds the header ID to the parse error when possible.

The error message uses the API error message when available. Network errors and token-provider errors pass through without conversion to `MailApiError`. Timeouts and caller cancellations use the platform error types.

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

After `reply.updated`, refresh reply status through HTTP. Use `message.deleted` and `outbound.deleted` as separate notices for inbound and sent mail.
After a handler failure, start a new connection with the last acknowledged cursor or the same consumer ID.

The client calls one event handler at a time. With `consumerId`, it sends that ID in the WebSocket URL and acknowledges each event after its handler succeeds. The server stores progress for that consumer. The client advances `cursor` only after the server accepts the acknowledgement. If event handling or acknowledgement fails, the client reports the error, closes the socket, and stops automatic reconnects.

Do not pass both `after` and `consumerId`. The server uses `after` for cursor-based replay and `consumer_id` for durable replay. The server rejects a request that includes both values.

Without `consumerId`, `cursor` remains in memory and is used when the connection reconnects. Store the cursor outside the client if it must survive a new process start. Make event handlers safe to run more than once.

The event has `event_id`, `cursor`, `event_type`, `occurred_at`, and `payload` fields. Event payloads signal that data changed. Read complete message data through HTTP methods.

## Runtime logging

The Node.js entry uses timestamped JSON logs through `@eliware/common/log` by default. Set `MAIL_CLIENT_LOG_LEVEL` or `LOG_LEVEL` to `debug` to enable debug records. The browser entry has no Node-only logging import and uses a silent logger by default. Supply an object with `debug`, `warn`, and `error` methods to inject a logger.

The client logs HTTP methods, response statuses, durations, error names, request IDs, and WebSocket lifecycle details. It does not log bearer tokens, message bodies, attachment bytes, event payloads, or full request addresses. Pass `logger` in event connection options to override the client logger for a WebSocket connection.
