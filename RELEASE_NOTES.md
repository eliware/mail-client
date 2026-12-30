# Release Notes

## 27.0.10 — 2026-12-30

### Added

- Use `messages.getReplies(id, options)` to read reply history without sending mail.
- Use `since` and paired timestamps and IDs to page through mail with equal timestamps.
- Operators can request retained messages and sent mail. The client checks that the server confirms access.
- TypeScript describes mailbox results, paging options and plain mail with `text`.

### Changed

- This version starts from 27.0.0 and keeps the 40 public methods from 27.0.1. Some team operations fail locally.
- Inspection, webhook status and reply previews use mailbox routes without a `teamMailV1` check.
- The client copies ordinary JSON and multipart requests before it requests a token.
- The guides describe local errors and retry limits. The local smoke example checks a reply preview.
- The tests cover tied timestamps, guard failures, repeated events and replay after a handler fails.
- The lockfile updates `electron-to-chromium` from 1.5.515 to 1.5.516.

### Fixed

- The client ignores callbacks from closed WebSockets so that late events cannot change the replay cursor.

### Breaking changes

- Unlike 27.0.1, `reply()` and `replyMultipart()` reject all calls. The client does not send guarded replies.
- The same limit applies to `send()` and `sendMultipart()` with `once` or `confirmationToken`. This includes `once: false`.
- The client reports `MailApiError` with status 501 and code `unsupported_action` before any token request or HTTP call.
- Team verification, task resolution, team reply status, open queues and separate inspection cursors also report `unsupported_action`.

### Migration

- If the client rejects a guard, stop the operation. Do not remove the guard to retry.
- For inspection, read `data.message`, `data.attachments` and `data.replies`. If the server omits `data.inspect`, that property raises `unsupported_action`.
- For webhook jobs, read `status` and `attempts`. The client also supports `state` and `requestCount`.
- Pass decimal IDs as strings. Keep the exact timestamp for each cursor.
- Before you retry an ordinary send, read the [retry limits](docs/api.md#send-data).

## 27.0.1 — 2026-12-30

### Added

- Verify and inspect mail with `messages.verifyMessage()` and `messages.inspectMessage()`. Use separate cursors for attachments, replies, webhooks and history.
- Check reply and webhook status with `messages.getReplyStatus()` and `messages.getWebhookStatus()`.
- Request open tasks with `queue=open` and a role credential. Use `messages.resolveMessage()` to resolve a task without deleting mail.
- Preview destinations with `messages.previewReply()`. Use `reply()` for JSON or `replyMultipart()` for files.
- Set `teamMailV1: true` in `events.read()` or `connectEvents()` to receive `reply.updated` events across reconnects.
- Use the new TypeScript declarations for team responses, inspection options and reply events.

### Changed

- The client checks server support before team actions. Guarded sends use the versioned reply route and do not retry through older routes.
- Guarded replies require a stable key and a boolean `once` value. Each attachment file supports one submission.
- The guides distinguish role credentials from operator credentials. Only an approved operator can delete mail globally.
- The package updates its specifications, tests and indirect development dependencies. The client separates Discord ID checks from multipart replies.

### Fixed

- The client keeps available request IDs from incomplete JSON responses and transport errors. It reports `reply_uncertain` when it cannot verify a guarded reply.

### Breaking changes

- The client rejects numeric mail IDs before requests.
- The `once` and `confirmationToken` fields select guarded replies in `send()` and `sendMultipart()`.

### Migration

- Keep mail IDs as decimal strings from the server.
- Before you start role clients, verify that every server instance reports `data.capabilities.teamMailV1: true`.
- For guarded sends, supply `replyToMessageId`, `idempotencyKey` and `once`.
- If the preview requires confirmation, confirm the destination before you pass `confirmationToken`.

## 27.0.0 — 2026-12-27

### Changed

- Update `@eliware/common` and `@eliware/test` to 27.0.0.

## 26.0.0 — 2026-12-25

### Changed

- Update `@eliware/common` and `@eliware/test` to 26.0.0.

### Fixed

- Keep durable WebSocket reconnects on the server-stored consumer cursor.
- Preserve listener registration errors when WebSocket setup fails.

## 24.0.0 — 2026-12-20

### Changed

- Update `@eliware/common` and `@eliware/test` to 24.0.0.

## 23.0.0 — 2026-12-20

### Changed

- Update `@eliware/common` and `@eliware/test` to 23.0.0.

### Fixed

- Accept Node.js WebSocket text frames in byte buffers.
- Close the socket if WebSocket listener registration fails.

## 21.0.0 — 2026-12-19

### Changed

- Update `@eliware/common` and `@eliware/test` to 21.0.0.

## 20.1.0 — 2026-12-17

### Changed

- Update `@eliware/common` and `@eliware/test` to 20.1.0.

## 19.2.0 — 2026-12-16

### Changed

- Update `@eliware/common` to 19.2.0.

### Fixed

- Preserve numeric close codes from Node WebSocket implementations.
- Use browser-compatible close codes for invalid frames and failed event handlers.

## 19.0.0 — 2026-12-12

### Changed

- Update package metadata to describe the HTTP API client, browser and Node.js support, and WebSocket events.
- Update `@eliware/common` to 19.0.0 for Node.js logging.

### Fixed

- Keep event connection state closed after `close()` when a late authentication frame arrives.

## 17.0.0 — 2026-12-06

### Added

- Expose event connection states through `connection.state` and the `onState` callback.
- Pass an `AbortSignal` to token providers. Abort it when a connection closes, a request times out, or the caller cancels a request.

### Changed

- Change package root exports from named exports to a default-exported object. Import the default object. Read `createMailClient` and `MailApiError` from it.
- Use `@eliware/common/log` and remove the direct `@eliware/log` dependency.
- Require server authentication and event messages to use JSON text WebSocket frames. Reject binary frames.

### Fixed

- Prevent duplicate reconnect timers from opening multiple event connections.
- Validate message IDs before validating Discord link data.
- Apply HTTP timeouts and caller cancellation while the token provider runs.

## 15.0.3 — 2026-10-30

### Added

- Add a package guide for runtime support, entrypoints, environment values, package contents, and publication.

### Changed

- Set the package version to 15.0.3.
- Send `consumer_id` in durable WebSocket requests and use the server-stored consumer cursor.
- Reject `after` when a WebSocket connection uses `consumerId`.
- Keep `ready` pending while automatic reconnect retries token-provider or socket failures.
- Update locked transitive dependencies and simplify README navigation.

### Fixed

- Stop queued event handlers after an earlier event handler fails.
- Reject browser WebSocket frames that contain binary `Blob` data.

## 15.0.2 — 2026-10-30

### Added

- Add timestamped JSON logs through `@eliware/log` for HTTP and WebSocket requests.
- Add debug-level lifecycle records controlled by `MAIL_CLIENT_LOG_LEVEL` or `LOG_LEVEL`.
- Add an end-user troubleshooting guide for authentication, browser access, WebSocket events, and logs.

### Changed

- Set the package version to 15.0.2.
- Replace the direct `@eliware/common` dependency with `@eliware/log`.
- Update locked dependencies and align the README and contributor guidance with repository conventions.
- Resolve request paths that start with `//` on the configured API address.
- Keep browser logging silent by default and allow injected loggers for HTTP and WebSocket calls.

### Fixed

- Resolve the WebSocket readiness promise when event processing fails.

## 15.0.1 — 2026-10-29

### Added

- Add an authenticated HTTP client for the mail-server API.
- Add methods for message lists, domains, lookups, sends, attachments, and event cursors.
- Add WebSocket authentication, event handling, replay cursors, and reconnect support.
- Add Node.js structured logging through `@eliware/log` and a browser-safe entry.
- Add TypeScript declarations, API documentation, tests, and a local smoke check.
- Keep OAuth sign-in and consumer migrations outside this package.
