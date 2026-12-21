import { expect, test } from "@jest/globals";
import createRequest from "../../../src/mail/transport/request.mjs";

test("executes an authenticated request", async () => {
  const request = createRequest({
    apiOrigin: "https://mail.test",
    getAccessToken: () => "token",
    fetchImpl: async (_url, options) => {
      expect(options.headers.get("authorization")).toBe("Bearer token");
      return new Response("{}");
    },
    timeoutMs: 1000,
    logger: { debug() {}, warn() {}, error() {} },
  });
  expect((await request("/api/status")).ok).toBe(true);
});
