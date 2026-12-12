function createEventConnectionState({ onState, onError, settleReady }) {
  let state = "connecting";

  function transition(nextState, details = {}) {
    if (
      state === nextState ||
      state === "closed" ||
      (state === "failed" && nextState !== "closed")
    ) {
      return;
    }
    const previousState = state;
    state = nextState;
    try {
      onState({ state, previousState, ...details });
    } catch {}
  }

  function report(error) {
    try {
      onError(error);
    } catch {}
  }

  function fail(error) {
    transition("failed", { error });
    report(error);
    settleReady(error);
  }

  return {
    get state() {
      return state;
    },
    transition,
    report,
    fail,
  };
}

export default createEventConnectionState;
