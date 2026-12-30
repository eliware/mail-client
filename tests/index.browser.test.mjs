import checkTeam from "../test-fixtures/team.mjs";
import { expect, jest, test } from "@jest/globals";
import mailClient from "../src/index.browser.mjs";

const { createMailClient } = mailClient;

test("exports a browser entry without a Node logger dependency", async () => {
  const fetchImpl = jest.fn(async () => new Response("{}", { status: 200 }));
  const client = createMailClient({
    baseUrl: "https://mail.example.test",
    getAccessToken: () => "temporary-token",
    fetchImpl,
  });

  await expect(client.request("/api/status")).resolves.toBeInstanceOf(Response);
});

test("checks the team mail contract", () => checkTeam(mailClient));
