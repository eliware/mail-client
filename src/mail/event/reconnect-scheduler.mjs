function createReconnectScheduler({
  enabled,
  retryDelayMs,
  maxReconnectDelayMs,
  isStopped,
  connect,
  lifecycle,
  logs,
  getCursor,
}) {
  let attempt = 0;
  let timer;

  function schedule(code, error) {
    if (
      isStopped() ||
      !enabled ||
      [1000, 1002, 1003, 1007, 1008, 1009, 1010, 4002, 4008, 4011].includes(code)
    )
      return false;
    if (timer !== undefined) return true;
    const delay = Math.min(retryDelayMs * 2 ** attempt, maxReconnectDelayMs);
    attempt += 1;
    lifecycle.transition("reconnecting", { closeCode: code, retryDelayMs: delay, attempt, error });
    logs.reconnectScheduled(code, delay, attempt, getCursor());
    timer = setTimeout(() => {
      timer = undefined;
      connect();
    }, delay);
    timer.unref?.();
    return true;
  }

  return {
    schedule,
    reset() {
      attempt = 0;
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = undefined;
    },
  };
}

export default createReconnectScheduler;
