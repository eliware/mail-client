import { expect, test } from "@jest/globals";
import validateEventOptions from "../../../src/mail/websocket/options.mjs";

const valid = {
  getAccessToken: () => "x",
  WebSocketImpl: class {},
  onEvent: () => {},
  onError: () => {},
  onState: () => {},
  retryDelayMs: 1,
  maxReconnectDelayMs: 2,
};

test("accepts valid optional event settings", () => {
  expect(() => validateEventOptions(valid)).not.toThrow();
  const logger = { debug() {}, warn() {}, error() {} };
  expect(() => validateEventOptions({ ...valid, logger })).not.toThrow();
  expect(() =>
    validateEventOptions({
      ...valid,
      consumerId: "consumer",
      acknowledgeEvent: () => {},
    }),
  ).not.toThrow();
});

test("rejects invalid required callbacks and constructors", () => {
  expect(() => validateEventOptions({ ...valid, getAccessToken: null })).toThrow();
  expect(() => validateEventOptions({ ...valid, WebSocketImpl: null })).toThrow();
  expect(() => validateEventOptions({ ...valid, onEvent: null })).toThrow();
  expect(() => validateEventOptions({ ...valid, onError: null })).toThrow();
  expect(() => validateEventOptions({ ...valid, onState: null })).toThrow();
});

test("rejects logger objects without all required methods", () => {
  expect(() => validateEventOptions({ ...valid, logger: {} })).toThrow(
    "logger must provide debug, warn, and error methods",
  );
  expect(() => validateEventOptions({ ...valid, logger: { debug() {} } })).toThrow(
    "logger must provide debug, warn, and error methods",
  );
  expect(() => validateEventOptions({ ...valid, logger: { debug() {}, warn() {} } })).toThrow(
    "logger must provide debug, warn, and error methods",
  );
});

test("rejects invalid consumers, retry values, and cursors", () => {
  expect(() => validateEventOptions({ ...valid, consumerId: "" })).toThrow();
  expect(() => validateEventOptions({ ...valid, consumerId: "consumer" })).toThrow();
  expect(() => validateEventOptions({ ...valid, retryDelayMs: -1 })).toThrow();
  expect(() => validateEventOptions({ ...valid, retryDelayMs: Infinity })).toThrow();
  expect(() => validateEventOptions({ ...valid, maxReconnectDelayMs: 0 })).toThrow();
  expect(() => validateEventOptions({ ...valid, maxReconnectDelayMs: Infinity })).toThrow();
  expect(() => validateEventOptions({ ...valid, after: "bad" })).toThrow(
    "after must be a decimal Snowflake cursor",
  );
  expect(() =>
    validateEventOptions({
      ...valid,
      after: "10",
      consumerId: "consumer",
      acknowledgeEvent: () => {},
    }),
  ).toThrow("after and consumerId cannot be used together");
});
