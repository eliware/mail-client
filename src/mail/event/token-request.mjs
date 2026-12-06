function createTokenRequest(getAccessToken) {
  const controller = new AbortController();

  function read() {
    if (controller.signal.aborted) return undefined;
    let onAbort;
    const aborted = new Promise((resolve) => {
      onAbort = () => resolve(undefined);
      controller.signal.addEventListener("abort", onAbort, { once: true });
    });
    let token;
    try {
      token = getAccessToken({ signal: controller.signal });
      if (token === null || typeof token !== "object" || typeof token.then !== "function") {
        controller.signal.removeEventListener("abort", onAbort);
        return token;
      }
    } catch (error) {
      controller.signal.removeEventListener("abort", onAbort);
      throw error;
    }
    return Promise.race([token, aborted]).finally(() =>
      controller.signal.removeEventListener("abort", onAbort),
    );
  }

  return { read, cancel: () => controller.abort() };
}

export default createTokenRequest;
