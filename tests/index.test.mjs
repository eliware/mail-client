import { expect, jest, test } from "@jest/globals";
import mailClient from "../src/index.mjs";

const { createMailClient, MailApiError } = mailClient;

test("exports the public client and error types", async () => {
  const mail = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "token",
    fetchImpl: jest.fn(async () => new Response("{}", { status: 200 })),
  });

  await expect(mail.request("/api/status")).resolves.toBeInstanceOf(Response);
  expect(new MailApiError(401, null)).toBeInstanceOf(Error);
});
