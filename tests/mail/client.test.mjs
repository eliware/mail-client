import { expect, test } from "@jest/globals";
import createMailClient from "../../src/mail/client.mjs";

test("validates the default client and event options", () => {
  expect(() => createMailClient()).toThrow("baseUrl must be a valid URL");
  const client = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "server-token",
  });
  expect(() => client.connectEvents()).toThrow("onEvent must be a function");
});
