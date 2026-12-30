import checkTeam from "../test-fixtures/team.mjs";
import { expect, jest, test } from "@jest/globals";
import mailClient from "../src/index.mjs";

const { createMailClient, MailApiError } = mailClient;

test("exports the public client and error types", async () => {
  const fetchImpl = jest.fn(async () => new Response("{}", { status: 200 }));
  const mail = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "token",
    fetchImpl,
  });

  await expect(mail.request("/api/status")).resolves.toBeInstanceOf(Response);
  expect(new MailApiError(401, null)).toBeInstanceOf(Error);
});

test("checks the team mail contract", () => checkTeam(mailClient));
