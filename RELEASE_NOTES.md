# Release Notes

## 27.0.1 — 2026-12-30

### Fixed

- Keep the request ID from the response header when a reply response ends before the client receives all JSON data.

### Breaking changes

- Pass mail IDs as strings. The client rejects numeric IDs before requests.

### Migration

- Keep the decimal strings when you read IDs from the server.

### Added

- Check verification, inspect messages, read reply and webhook status, preview replies, and resolve open tasks.
- Request open tasks with `queue=open`. The client checks server support before team actions.

- Set `teamMailV1: true` in `events.read()` or `connectEvents()` to receive `reply.updated` events.

- Use `reply` for guarded JSON replies or `replyMultipart` for guarded replies with files.
- Both methods check server support before submission and report uncertain outcomes without automatic retries.

### Changed

- Define Phase 1 requirements for typed mail verification, inspection, reply previews, guarded replies, resolution, and optional events.
- Clarify that consumers must test the package archive before using the new API.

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
