const maxDiscordSnowflake = 18_446_744_073_709_551_615n;
function validateDiscordIds(channelId, messageId) {
  for (const [name, value] of [
    ["discordChannelId", channelId],
    ["discordMessageId", messageId],
  ]) {
    if (
      typeof value !== "string" ||
      !/^[1-9]\d{0,19}$/u.test(value) ||
      BigInt(value) > maxDiscordSnowflake
    ) {
      throw new TypeError(`${name} must be a valid Discord Snowflake ID`);
    }
  }
}

export default validateDiscordIds;
