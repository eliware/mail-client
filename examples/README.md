# Examples

The [basic example](basic.mjs) sends an authenticated request to the mail API status route.
The [smoke check](mail-client-smoke.mjs) uses a local HTTP server and a fake WebSocket.

## Basic example

### Prerequisites

Use Node.js 26 or later. Set `MAIL_API_URL` and `MAIL_API_TOKEN` in the local environment. Do not commit credentials.

### Command

Run `node examples/basic.mjs` from the repository root.

### Expected result

The example prints the JSON response from the configured mail API. The API must be reachable and the token must have access to the status route.

## Smoke check

Use Node.js 26 or later. The smoke check needs no credentials or live mail service. It starts a local API server and a fake WebSocket. It checks token requests, status requests, a reply preview, authentication and event delivery.

Run `npm run smoke` from the package root.

The check prints `mail-client smoke check passed` when each operation succeeds.
