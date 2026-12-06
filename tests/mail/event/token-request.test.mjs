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

test("rejects a read when canceled before it starts", async () => {
  const getAccessToken = jest.fn();
  const request = createTokenRequest(getAccessToken);

  request.cancel();

  await expect(request.read()).rejects.toMatchObject({ name: "AbortError" });
  expect(getAccessToken).not.toHaveBeenCalled();
});

test("removes the abort listener when the provider throws", () => {
  const error = new Error("token provider failed");
  const request = createTokenRequest(() => {
    throw error;
  });

  expect(() => request.read()).toThrow(error);
});

test("handles a provider that aborts its own request", async () => {
  let request;
  request = createTokenRequest(() => {
    request.cancel();
    return "test-token";
  });

  await expect(request.read()).rejects.toMatchObject({ name: "AbortError" });
});

test("settles a pending token request when canceled", async () => {
  let signal;
  const request = createTokenRequest((options) => {
    signal = options.signal;
    return new Promise(() => {});
  });
  const token = request.read();

  request.cancel();

  await expect(token).rejects.toMatchObject({ name: "AbortError" });
  expect(signal.aborted).toBe(true);
});

test("aborts a pending token request when its external signal aborts", async () => {
  const controller = new AbortController();
  let signal;
  const request = createTokenRequest((options) => {
    signal = options.signal;
    return new Promise(() => {});
  }, controller.signal);
  const token = request.read();

  controller.abort();

  await expect(token).rejects.toMatchObject({ name: "AbortError" });
  expect(signal.aborted).toBe(true);
});
