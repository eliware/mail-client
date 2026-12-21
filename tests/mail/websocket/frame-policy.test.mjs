import { expect, test } from "@jest/globals";
import isBinaryFrame from "../../../src/mail/websocket/frame-policy.mjs";

test("distinguishes Node text buffers from binary frames", () => {
  const bytes = Buffer.from("{}");
  expect(isBinaryFrame(bytes, false)).toBe(false);
  expect(isBinaryFrame(bytes, true)).toBe(true);
  expect(isBinaryFrame(bytes)).toBe(true);
  expect(isBinaryFrame({ data: bytes })).toBe(true);
  expect(isBinaryFrame({ data: "{}" })).toBe(false);
});
