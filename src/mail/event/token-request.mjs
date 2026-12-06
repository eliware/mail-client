function createTokenRequest(getAccessToken, externalSignal) {
  const controller = new AbortController();
  const signal = externalSignal
    ? AbortSignal.any([controller.signal, externalSignal])
    : controller.signal;

  function read() {
    if (signal.aborted) return Promise.reject(signal.reason);
    let token;
    try {
      token = getAccessToken({ signal });
    } catch (error) {
      if (signal.aborted) return Promise.reject(signal.reason);
      throw error;
    }
    if (signal.aborted) return Promise.reject(signal.reason);
    if (token === null || typeof token !== "object" || typeof token.then !== "function")
      return token;
    let onAbort;
    const aborted = new Promise((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
    });
    return Promise.race([token, aborted]).finally(() =>
      signal.removeEventListener("abort", onAbort),
    );
  }

  return { read, cancel: () => controller.abort() };
}

export default createTokenRequest;
