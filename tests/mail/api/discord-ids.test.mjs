import { expect, test } from "@jest/globals";
import validateDiscordIds from "../../../src/mail/api/discord-ids.mjs";

test("accepts decimal Discord IDs within the unsigned 64-bit range", () => {
  expect(() => validateDiscordIds("1", "18446744073709551615")).not.toThrow();
  for (const invalid of [1, "0", "01", "18446744073709551616"]) {
    expect(() => validateDiscordIds(invalid, "1")).toThrow(
      "discordChannelId must be a valid Discord Snowflake ID",
    );
    expect(() => validateDiscordIds("1", invalid)).toThrow(
      "discordMessageId must be a valid Discord Snowflake ID",
    );
  }
});
