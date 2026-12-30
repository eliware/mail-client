import { jest } from "@jest/globals";

export const envelope = (data) => Response.json({ data, request_id: "fixture" });
export function fixture(entry, handler) {
  const fetchImpl = jest.fn((url, options) => handler(new URL(String(url)), options));
  const client = entry.createMailClient({
    baseUrl: "https://mail.test",
    getAccessToken: () => "fixture",
    logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn() },
    fetchImpl,
  });
  return { client, fetchImpl };
}
