import MailApiError from "./error.mjs";

export default async function requireTeam(requestJson) {
  const status = await requestJson("/api/status");
  if (status.data?.capabilities?.teamMailV1 !== true) {
    throw new MailApiError(501, {
      error: {
        code: "unsupported_action",
        message: "The server does not support team mail.",
      },
      request_id: status.request_id,
    });
  }
}
