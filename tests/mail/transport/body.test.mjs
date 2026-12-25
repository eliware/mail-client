import { expect, test } from "@jest/globals";
import prepareBody from "../../../src/mail/transport/body.mjs";

test("serializes plain objects as JSON and preserves an explicit content type", () => {
  const headers = new Headers();
  expect(prepareBody({ ok: true }, headers)).toBe('{"ok":true}');
  expect(headers.get("content-type")).toBe("application/json");

  const explicitHeaders = new Headers({ "content-type": "application/custom+json" });
  expect(prepareBody({ ok: true }, explicitHeaders)).toBe('{"ok":true}');
  expect(explicitHeaders.get("content-type")).toBe("application/custom+json");
});

test("preserves native Fetch body values", () => {
  const headers = new Headers();
  const form = new FormData();
  form.set("to", "eli@example.test");
  const blob = new Blob(["attachment"], { type: "text/plain" });
  const params = new URLSearchParams({ to: "eli@example.test" });
  const bytes = new Uint8Array([1, 2, 3]);

  for (const body of [form, "body", blob, params, bytes, null, undefined]) {
    expect(prepareBody(body, headers)).toBe(body);
  }
  expect(headers.has("content-type")).toBe(false);
});
