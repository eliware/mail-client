import { expect, jest, test } from "@jest/globals";
import requireTeam from "../../../src/mail/api/require-team.mjs";

test("requires explicit team support", async () => {
  const read = jest
    .fn()
    .mockResolvedValueOnce({ request_id: "old" })
    .mockResolvedValueOnce({ data: { capabilities: { teamMailV1: true } } });
  await expect(requireTeam(read)).rejects.toMatchObject({
    code: "unsupported_action",
    requestId: "old",
  });
  await expect(requireTeam(read)).resolves.toBeUndefined();
});
