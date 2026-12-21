import { expect, test } from "@jest/globals";
import errorPayload from "../../../src/mail/transport/error-payload.mjs";

test("reads JSON, text, and unreadable error bodies", async () => {
  await expect(errorPayload(new Response('{"error":"bad"}'))).resolves.toEqual({ error: "bad" });
  await expect(errorPayload(new Response("bad"))).resolves.toBe("bad");
  const unreadable = {
    clone() {
      throw new Error("unreadable");
    },
  };
  await expect(errorPayload(unreadable)).resolves.toBeNull();
});
