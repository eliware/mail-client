import { createLogger } from "@eliware/common/log";
import createClient from "./mail/client.mjs";
import MailApiError from "./mail/api/error.mjs";

const defaultLogger = createLogger({
  level: process.env.MAIL_CLIENT_LOG_LEVEL ?? process.env.LOG_LEVEL ?? "info",
  format: "json",
  timestamp: true,
  keys: ["token", "access_token", "authorization", "body", "payload", "attachments"],
});

function createMailClient(options) {
  return createClient({ ...options, logger: options?.logger ?? defaultLogger });
}

export default { createMailClient, MailApiError };
