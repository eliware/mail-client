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
    if (isStopped() || !enabled || [1000, 1002, 1003, 1007, 1008, 1009, 1010].includes(code))
      return false;
    const delay = Math.min(retryDelayMs * 2 ** attempt, maxReconnectDelayMs);
    attempt += 1;
    lifecycle.transition("reconnecting", { closeCode: code, retryDelayMs: delay, attempt, error });
    logs.reconnectScheduled(code, delay, attempt, getCursor());
    timer = setTimeout(connect, delay);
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
    },
  };
}

export default createReconnectScheduler;
