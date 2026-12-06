import { expect, jest, test } from "@jest/globals";
import createTokenRequest from "../../../src/mail/event/token-request.mjs";

test("passes an abort signal to the token provider", async () => {
  const getAccessToken = jest.fn(({ signal }) => {
    expect(signal).toBeInstanceOf(AbortSignal);
    return "test-token";
  });
  const request = createTokenRequest(getAccessToken);

  expect(request.read()).toBe("test-token");
  expect(getAccessToken).toHaveBeenCalledTimes(1);
});

test("returns no token when canceled before a read", () => {
  const getAccessToken = jest.fn();
  const request = createTokenRequest(getAccessToken);

  request.cancel();

  expect(request.read()).toBeUndefined();
  expect(getAccessToken).not.toHaveBeenCalled();
});

test("removes the abort listener when the provider throws", () => {
  const error = new Error("token provider failed");
  const request = createTokenRequest(() => {
    throw error;
  });

  expect(() => request.read()).toThrow(error);
});

test("settles a pending token request when canceled", async () => {
  let signal;
  const request = createTokenRequest((options) => {
    signal = options.signal;
    return new Promise(() => {});
  });
  const token = request.read();

  request.cancel();

  await expect(token).resolves.toBeUndefined();
  expect(signal.aborted).toBe(true);
});
