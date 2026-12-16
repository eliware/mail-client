import { expect, jest, test } from "@jest/globals";
import createReconnectScheduler from "../../../src/mail/event/reconnect-scheduler.mjs";

test("schedules bounded retries and rejects terminal close codes", () => {
  jest.useFakeTimers();
  const connect = jest.fn();
  const transition = jest.fn();
  const logs = { reconnectScheduled: jest.fn() };
  const scheduler = createReconnectScheduler({
    enabled: true,
    retryDelayMs: 10,
    maxReconnectDelayMs: 15,
    isStopped: () => false,
    connect,
    lifecycle: { transition },
    logs,
    getCursor: () => "7",
  });

  expect(scheduler.schedule(1006)).toBe(true);
  expect(scheduler.schedule(1006)).toBe(true);
  expect(jest.getTimerCount()).toBe(1);
  expect(logs.reconnectScheduled).toHaveBeenLastCalledWith(1006, 10, 1, "7");
  jest.advanceTimersByTime(10);
  expect(connect).toHaveBeenCalledTimes(1);
  expect(scheduler.schedule(1006)).toBe(true);
  expect(logs.reconnectScheduled).toHaveBeenLastCalledWith(1006, 15, 2, "7");
  expect(scheduler.schedule(1008)).toBe(false);
  for (const code of [4002, 4008, 4011]) {
    expect(scheduler.schedule(code)).toBe(false);
  }
  scheduler.reset();
  scheduler.cancel();
  jest.useRealTimers();
});
